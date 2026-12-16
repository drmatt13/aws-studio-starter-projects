import { databaseAccessPolicy, type Database, type ProjectRecord, type ProjectRepository } from "@repo/database";
import { createAccessRuntime, type AccessRow } from "aws-studio/database/access-runtime";
import { createGraphQLContext } from "../graphql-context";

/** The in-memory equivalent of Project's owner-scoped read and transaction boundary. */
export function projectFixtureContext(
  sub: string,
  users: object,
  projects: ProjectRepository,
  stored: readonly ProjectRecord[],
  memberships: readonly AccessRow[] = [],
) {
  const { policy, rows, settings } = databaseAccessPolicy;
  const records: Record<string, readonly AccessRow[]> = { Project: stored, ProjectMember: memberships };
  const access = createAccessRuntime(policy, rows, settings, {
    find: async (model, where) => (records[model] ?? []).filter((row) =>
      Object.entries(where).every(([field, value]) => row[field] === value)),
  });
  const projectPolicy: Database["projectPolicy"] = {
    createWithAccess: (authorizeAndCreate) => authorizeAndCreate(access.snapshot(), projects.create),
    writeOwnedProject: async (id, ownerId, authorizeAndWrite) => {
      const row = stored.find((candidate) => candidate.id === id && candidate.ownerId === ownerId);
      if (!row) return null;
      return authorizeAndWrite({
        row,
        runtime: access.snapshot(),
        update: (input) => projects.updateOwnedById(id, ownerId, input),
        remove: () => projects.deleteOwnedById(id, ownerId),
      });
    },
  };
  const database = { users, projects, projectPolicy, access: { forRequest: () => access.snapshot() } };
  return createGraphQLContext({ idToken: "synthetic-session", payload: { sub, token_use: "id" } }, database as unknown as Database);
}
