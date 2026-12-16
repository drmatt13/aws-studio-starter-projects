import assert from "node:assert/strict";
import { test } from "node:test";
import { graphql } from "graphql";
import type { ProjectRecord, ProjectRepository, UserRecord } from "@repo/database";
import { rolePolicies } from "../../../../packages/api-contract/src/generated/access-policy";
import { projectFixtureContext } from "../test-support/project-policy";
import { schema } from "./index";
import { lambdaHandler } from "../index";

/**
 * The authorization inventory: how every root field decides whose rows it
 * touches. `session` fields act only on the signed-in user's own row. Owner fields act on projects
 * whose ownerId is that user. Task access is swept in task.test.ts. A new root field
 * fails the inventory test until it is classified here and swept below.
 */
const inventory = {
  Query: { currentUser: "session", projects: "owner", tasks: "access graph", taskCount: "access graph" },
  Mutation: {
    updateCurrentUser: "session",
    createProject: "owner",
    setProjectArchived: "owner",
    deleteProject: "owner",
    updateTask: "access graph",
  },
} as const;

const OWNER = "user-owner";
const CALLER = "user-caller";
const foreign: ProjectRecord = {
  id: "project-foreign",
  ownerId: OWNER,
  name: "Someone else's",
  description: null,
  archived: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

/**
 * Repositories that behave like their owner-scoped statements, plus a
 * membership granting the caller `role` on the foreign project. The owner-scoped repository still constrains GraphQL reads and writes.
 */
function fixture(role: string | null, status: "ACTIVE" | "SUSPENDED" = "ACTIVE") {
  const ownerIds: string[] = [];
  const subs: string[] = [];
  const projects: ProjectRepository = {
    listByOwner: async (ownerId) => { ownerIds.push(ownerId); return ownerId === OWNER ? [foreign] : []; },
    create: async (input) => { ownerIds.push(input.ownerId); return { ...foreign, id: "project-new", ...input }; },
    updateOwnedById: async (id, ownerId, input) => { ownerIds.push(ownerId); return id === foreign.id && ownerId === OWNER ? { ...foreign, ...input } : null; },
    deleteOwnedById: async (id, ownerId) => { ownerIds.push(ownerId); return id === foreign.id && ownerId === OWNER ? foreign : null; },
  };
  const me = { id: CALLER, cognitoSub: "sub-caller", email: "caller@example.com", firstName: "C", lastName: "", createdAt: foreign.createdAt, updatedAt: foreign.updatedAt } as UserRecord;
  const users = {
    findByCognitoSub: async (sub: string) => { subs.push(sub); return sub === me.cognitoSub ? me : null; },
    updateByCognitoSub: async (sub: string, input: Partial<UserRecord>) => { subs.push(sub); return sub === me.cognitoSub ? { ...me, ...input } : null; },
  };
  const contextValue = projectFixtureContext(me.cognitoSub, users, projects, [foreign],
    role ? [{ projectId: foreign.id, userId: CALLER, role, status }] : [],
  );
  return {
    ownerIds,
    subs,
    run: (source: string, variableValues?: Record<string, unknown>) =>
      graphql({ schema, source, variableValues, contextValue }),
  };
}

const roles = rolePolicies.ProjectRole.values;

test("every root field is in the authorization inventory", () => {
  const fields = (type: ReturnType<typeof schema.getQueryType>) => Object.keys(type?.getFields() ?? {}).sort();
  assert.deepEqual(fields(schema.getQueryType()), Object.keys(inventory.Query).sort());
  assert.deepEqual(fields(schema.getMutationType()), Object.keys(inventory.Mutation).sort());
});

test("the role sweep covers every ProjectRole", () => {
  assert.deepEqual([...roles].sort(), ["CONTRIBUTOR", "MANAGER", "OWNER", "VIEWER"]);
});

for (const role of roles) {
  test(`a ${role} member who is not the owner reaches no foreign project`, async () => {
    const { run, ownerIds } = fixture(role);

    const list = await run("{ projects { id } }");
    assert.equal(list.errors, undefined);
    assert.deepEqual(JSON.parse(JSON.stringify(list.data)), { projects: [] });

    const archive = await run(
      "mutation($id: ID!) { setProjectArchived(id: $id, archived: true) { project { id } } }",
      { id: foreign.id },
    );
    assert.equal(archive.errors?.[0]?.extensions.code, "NOT_FOUND");

    const remove = await run("mutation($id: ID!) { deleteProject(id: $id) { deletedId } }", { id: foreign.id });
    assert.equal(remove.errors?.[0]?.extensions.code, "NOT_FOUND");

    const created = await run(
      "mutation($data: CreateProjectInput!) { createProject(data: $data) { project { id } } }",
      { data: { name: "Mine" } },
    );
    assert.equal(created.errors, undefined);

    assert.ok(ownerIds.length >= 2);
    assert.deepEqual([...new Set(ownerIds)], [CALLER], "owner fields scope by the session user only");
  });
}

test("suspended members and nonmembers have no foreign Project access", async () => {
  for (const [role, status] of [["OWNER", "SUSPENDED"], [null, "ACTIVE"]] as const) {
    const { run } = fixture(role, status);
    const listed = await run("{ projects { id } currentUser { id } }");
    assert.equal(listed.errors, undefined);
    assert.deepEqual(JSON.parse(JSON.stringify(listed.data)), { projects: [], currentUser: { id: CALLER } });
    for (const source of [
      'mutation($id: ID!) { setProjectArchived(id: $id, archived: true) { project { id } } }',
      'mutation($id: ID!) { deleteProject(id: $id) { deletedId } }',
    ]) {
      const result = await run(source, { id: foreign.id });
      assert.equal(result.errors?.[0]?.extensions.code, "NOT_FOUND");
    }
  }
});

test("session fields act only on the signed-in user's row", async () => {
  const { run, subs } = fixture("VIEWER");
  const current = await run("{ currentUser { id } }");
  assert.equal(current.errors, undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(current.data)), { currentUser: { id: CALLER } });

  const updated = await run(
    "mutation($data: UpdateCurrentUserInput!) { updateCurrentUser(data: $data) { user { id firstName } } }",
    { data: { firstName: "New" } },
  );
  assert.equal(updated.errors, undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(updated.data)), { updateCurrentUser: { user: { id: CALLER, firstName: "New" } } });

  assert.deepEqual([...new Set(subs)], ["sub-caller"]);
});


test("GraphQL refuses a missing session before reaching Project authorization", async () => {
  const event = { version: "2.0", headers: {}, requestContext: { http: { method: "POST" } } };
  const result = await lambdaHandler(event as Parameters<typeof lambdaHandler>[0], {} as Parameters<typeof lambdaHandler>[1]);
  assert.equal((result as { statusCode: number }).statusCode, 401);
  assert.deepEqual(JSON.parse((result as { body: string }).body), { message: "Unauthorized" });
});
