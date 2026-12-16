import assert from "node:assert/strict";
import { test } from "node:test";
import type { DatabaseClient } from "../src/client.js";
import type { ProjectRecord } from "../src/contracts.js";
import { createProjectPolicyRepository, createProjectRepository } from "../src/projects.js";

const row: ProjectRecord = { id: "project", ownerId: "owner", name: "Example", description: null, archived: false, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" };
function fixture(result: ProjectRecord | null = row) {
  const calls: unknown[] = [];
  const project = {
    where: (filter: unknown) => {
      calls.push(["where", filter]);
      return { all: async () => { calls.push(["all"]); return result ? [result] : []; },
        update: async (input: unknown) => { calls.push(["update", input]); return result; },
        delete: async () => { calls.push(["delete"]); return result; } };
    },
    create: async (input: unknown) => { calls.push(["create", input]); return row; },
  };
  return { calls, repository: createProjectRepository({ orm: { public: { Project: project } } } as unknown as DatabaseClient) };
}

test("Project list filters the actual repository statement by the caller's owner", async () => {
  const { calls, repository } = fixture();
  assert.deepEqual(await repository.listByOwner("owner"), [row]);
  assert.deepEqual(calls, [["where", { ownerId: "owner" }], ["all"]]);
});

test("Project update and delete bind id and owner in the same persistence statement", async () => {
  const { calls, repository } = fixture();
  assert.deepEqual(await repository.updateOwnedById("project", "owner", { archived: true }), row);
  assert.deepEqual(await repository.deleteOwnedById("project", "owner"), row);
  assert.deepEqual(calls, [["where", { id: "project", ownerId: "owner" }], ["update", { archived: true }], ["where", { id: "project", ownerId: "owner" }], ["delete"]]);
});

test("Project statements preserve missing/foreign-row results and only explicit create inputs", async () => {
  const { calls, repository } = fixture(null);
  assert.equal(await repository.updateOwnedById("missing", "owner", { name: "Updated" }), null);
  assert.equal(await repository.deleteOwnedById("foreign", "owner"), null);
  assert.deepEqual(await repository.create({ name: "Example", ownerId: "owner", description: "Notes" }), row);
  assert.deepEqual(calls, [["where", { id: "missing", ownerId: "owner" }], ["update", { name: "Updated" }], ["where", { id: "foreign", ownerId: "owner" }], ["delete"], ["create", { name: "Example", ownerId: "owner", description: "Notes" }]]);
});


test("a checked Project write locks the owner predicate before authorizing and retains it on update", async () => {
  const calls: unknown[] = [];
  const repository = createProjectPolicyRepository({
    raw: {
      sql: (strings: TemplateStringsArray, ...values: string[]) => ({
        returnsRow: () => ({ build: () => ({ sql: strings.join("?"), values }) }),
      }),
    },
    transaction: async (write: (transaction: unknown) => Promise<ProjectRecord | null>) => write({
      query: async (statement: { sql: string; values: string[] }) => {
        assert.match(statement.sql, /FROM public\.projects\s+WHERE id = \?::uuid AND owner_id = \?::uuid\s+FOR UPDATE/);
        calls.push(["lock", ...statement.values]);
        return statement.values[1] === row.ownerId ? [{ present: 1 }] : [];
      },
      orm: { public: { Project: {
        first: async (filter: unknown) => { calls.push(["stored", filter]); return row; },
        where: (filter: unknown) => ({
          update: async (input: object) => { calls.push(["update", filter, input]); return { ...row, ...input }; },
        }),
      } } },
    }),
  } as unknown as DatabaseClient);

  assert.equal(await repository.writeOwnedProject(row.id, "foreign", async () => assert.fail("The foreign caller reached the write")), null);
  const updated = await repository.writeOwnedProject(row.id, row.ownerId, async ({ row: stored, runtime, update }) => {
    calls.push(["authorize", stored.id]);
    const changes = { archived: true };
    assert.equal((await runtime.authorize("Project", "update", stored, { id: row.ownerId }, changes, "archiveOwnedProject")).allowed, true);
    return update(changes);
  });
  assert.equal(updated?.archived, true);
  assert.deepEqual(calls, [
    ["lock", row.id, "foreign"],
    ["lock", row.id, row.ownerId],
    ["stored", { id: row.id, ownerId: row.ownerId }],
    ["authorize", row.id],
    ["update", { id: row.id, ownerId: row.ownerId }, { archived: true }],
  ]);
});
