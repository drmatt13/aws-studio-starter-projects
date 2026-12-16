import type { AccessRuntime } from "aws-studio/database/access-runtime";
import type { DatabaseClient } from "./client.js";
import type { ProjectRecord, ProjectRepository, UpdateProjectInput } from "./contracts.js";
import { createAccessRepository } from "./demo-board.js";

/**
 * Ownership is part of every statement. An update or delete matches on id
 * *and* owner, so another user's row is indistinguishable from a missing one
 * and there is no gap between checking ownership and writing.
 */
export function createProjectRepository(
  client: Pick<DatabaseClient, "orm">,
): ProjectRepository {
  const projects = client.orm.public.Project;

  return {
    listByOwner: async (ownerId) => projects.where({ ownerId }).all(),
    create: async (input) => projects.create(input),
    updateOwnedById: async (id, ownerId, input) =>
      projects.where({ id, ownerId }).update(input),
    deleteOwnedById: async (id, ownerId) =>
      projects.where({ id, ownerId }).delete(),
  };
}


interface OwnedProjectWrite {
  readonly row: ProjectRecord;
  readonly runtime: AccessRuntime;
  update(input: UpdateProjectInput): Promise<ProjectRecord | null>;
  remove(): Promise<ProjectRecord | null>;
}

/** Project writes for the GraphQL owner API. The resolver supplies the checked program. */
export function createProjectPolicyRepository(client: DatabaseClient) {
  return {
    createWithAccess: (
      authorizeAndCreate: (runtime: AccessRuntime, create: ProjectRepository["create"]) => Promise<ProjectRecord>,
    ): Promise<ProjectRecord> => client.transaction((transaction) => authorizeAndCreate(
      createAccessRepository(transaction).forRequest(),
      createProjectRepository(transaction).create,
    )),

    writeOwnedProject: (
      id: string,
      ownerId: string,
      authorizeAndWrite: (write: OwnedProjectWrite) => Promise<ProjectRecord | null>,
    ): Promise<ProjectRecord | null> => client.transaction(async (transaction) => {
      const locked = await transaction.query(client.raw.sql`
        SELECT 1 AS present FROM public.projects
        WHERE id = ${id}::uuid AND owner_id = ${ownerId}::uuid
        FOR UPDATE
      `.returnsRow({ present: "pg/int4@1" }).build());
      if (locked.length === 0) return null;

      const row = await transaction.orm.public.Project.first({ id, ownerId });
      if (!row) return null;
      const projects = createProjectRepository(transaction);
      return authorizeAndWrite({
        row,
        runtime: createAccessRepository(transaction).forRequest(),
        update: (input) => projects.updateOwnedById(id, ownerId, input),
        remove: () => projects.deleteOwnedById(id, ownerId),
      });
    }),
  };
}
