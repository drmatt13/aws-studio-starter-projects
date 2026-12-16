import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { graphql } from "graphql";
import { databaseAccessPolicy, type Database, type TaskRecord } from "@repo/database";
import { createAccessRuntime, type AccessRow } from "aws-studio/database/access-runtime";
import { readClientAccess } from "aws-studio/database/client-access";
import { createGraphQLContext } from "../graphql-context";
import { schema } from "./index";

const projectId = "6f1c1d1e-0000-4000-8000-0000000000aa";
const userId = "6f1c1d1e-0000-4000-8000-000000000001";
const otherUserId = "6f1c1d1e-0000-4000-8000-000000000002";
const taskIds = {
  confidential: "6f1c1d1e-0000-4000-8000-0000000000b1",
  open: "6f1c1d1e-0000-4000-8000-0000000000b2",
};
const now = "2026-01-01T00:00:00.000Z";
const project = { id: projectId, ownerId: userId };
const template: TaskRecord = {
  id: taskIds.confidential,
  projectId,
  title: "Example",
  details: null,
  status: "TODO",
  priority: "LOW",
  confidential: true,
  completedAt: null,
  internalNotes: "private fixture",
  createdAt: now,
  updatedAt: now,
};

const list = `query($projectId: ID!) {
  tasks(projectId: $projectId, limit: 1) { id }
  later: tasks(projectId: $projectId, offset: 1, limit: 1) { id }
  taskCount(projectId: $projectId)
}`;
const update = `mutation($projectId: ID!, $id: ID!, $data: UpdateTaskInput!) {
  updateTask(projectId: $projectId, id: $id, data: $data) { task { id title confidential } }
}`;

function fixture(
  role: string | null,
  status: "ACTIVE" | "SUSPENDED" = "ACTIVE",
  id = userId,
  accessPolicy = databaseAccessPolicy,
) {
  const membership = role ? { projectId, userId: id, role, status } : undefined;
  const tasks = [template, { ...template, id: taskIds.open, confidential: false }];
  const rows: Record<string, readonly AccessRow[]> = {
    Project: [project],
    ProjectMember: membership ? [membership] : [],
    Task: tasks,
  };
  const writes: string[] = [];
  const { policy, rows: rowAccess, settings } = accessPolicy;
  const access = createAccessRuntime(policy, rowAccess, settings, {
    find: async (model, where) => (rows[model] ?? []).filter((row) =>
      Object.entries(where).every(([field, value]) => row[field] === value)),
  });
  const session = { idToken: "synthetic-session", payload: { token_use: "id", sub: "fixture-subject" } };
  const database = {
    users: { findByCognitoSub: async (subject: string) => subject === session.payload.sub ? { id } : null },
    access: { forRequest: () => access.snapshot() },
    taskPolicy: {
      listByProject: async (project: string) => tasks.filter((candidate) => candidate.projectId === project),
      updateWithAccess: async (...[project, taskId, actor, write]: Parameters<Database["taskPolicy"]["updateWithAccess"]>) => {
        assert.equal(actor, id);
        const row = tasks.find((candidate) => candidate.projectId === project && candidate.id === taskId);
        if (!row || !membership) return null;
        return write({
          row,
          runtime: access.snapshot(),
          update: async (changes) => {
            writes.push(row.id);
            return { ...row, ...changes };
          },
        });
      },
    },
  } as unknown as Database;
  const run = (source: string, variables?: Record<string, unknown>) => graphql({
    schema, source, variableValues: { projectId, ...variables }, contextValue: createGraphQLContext(session, database),
  });
  return { run, writes };
}

for (const [label, role, status, id, confidential, open, canEdit] of [
  ["owner without membership", null, "ACTIVE", userId, false, false, false],
  ["OWNER", "OWNER", "ACTIVE", userId, true, true, true],
  ["MANAGER", "MANAGER", "ACTIVE", otherUserId, true, true, true],
  ["CONTRIBUTOR", "CONTRIBUTOR", "ACTIVE", otherUserId, false, true, true],
  ["VIEWER", "VIEWER", "ACTIVE", otherUserId, false, true, false],
  ["suspended member", "OWNER", "SUSPENDED", otherUserId, false, false, false],
  ["nonmember", null, "ACTIVE", otherUserId, false, false, false],
] as const) {
  test(`${label}: visible Task rows determine pages, count and write outcome`, async () => {
    const { run, writes } = fixture(role, status, id);
    const result = await run(list);
    assert.equal(result.errors, undefined);
    const visible = [
      ...(confidential ? [{ id: taskIds.confidential }] : []),
      ...(open ? [{ id: taskIds.open }] : []),
    ];
    assert.deepEqual(JSON.parse(JSON.stringify(result.data)), {
      tasks: visible.slice(0, 1), later: visible.slice(1), taskCount: visible.length,
    });
    const changed = await run(update, { id: taskIds.open, data: { title: "New title" } });
    if (canEdit) {
      assert.equal(changed.errors, undefined);
      assert.deepEqual(writes, [taskIds.open]);
    } else {
      assert.equal(changed.errors![0].extensions.code, open ? "FORBIDDEN" : "NOT_FOUND");
      assert.deepEqual(writes, []);
    }
  });
}

test("a confidential Task denies a non-reader write and protected fields never reach persistence", async () => {
  const contributor = fixture("CONTRIBUTOR");
  const confidential = await contributor.run(update, { id: taskIds.confidential, data: { title: "Revised" } });
  assert.equal(confidential.errors![0].extensions.code, "NOT_FOUND");
  assert.deepEqual(contributor.writes, []);

  const owner = fixture("OWNER");
  const internal = await owner.run("query($projectId: ID!) { tasks(projectId: $projectId) { internalNotes } }");
  assert.match(internal.errors![0].message, /Cannot query field "internalNotes"/);
  const readonly = await owner.run(update, { id: taskIds.open, data: { completedAt: now } });
  assert.match(readonly.errors![0].message, /Field "completedAt" is not defined/);
  assert.deepEqual(owner.writes, []);
});

test("concurrent callers do not share a resolved viewer or membership", async () => {
  const owner = fixture("OWNER");
  const viewer = fixture("VIEWER", "ACTIVE", otherUserId);
  const [ownerResult, viewerResult] = await Promise.all([owner.run(list), viewer.run(list)]);
  assert.equal(ownerResult.data?.taskCount, 2);
  assert.equal(viewerResult.data?.taskCount, 1);
});


test("a protected enum value is refused by the bound mutation", async () => {
  const contract = readFileSync(join(__dirname, "../../../../packages/database/prisma/contract.prisma"), "utf8");
  const protectedPriority = contract.replace('  URGENT = "URGENT"', '  /// @access(protected)\n  URGENT = "URGENT"');
  assert.notEqual(protectedPriority, contract);
  const { rows, policy, settings, problems } = readClientAccess(protectedPriority);
  assert.deepEqual(problems, []);
  const owner = fixture("OWNER", "ACTIVE", userId, { rows, policy, settings });
  const result = await owner.run(update, { id: taskIds.open, data: { priority: "URGENT" } });
  assert.equal(result.errors![0].extensions.code, "BAD_USER_INPUT");
  assert.deepEqual(owner.writes, []);
});

test("an accepted edit returns no row when the new values hide it from the contributor", async () => {
  const contributor = fixture("CONTRIBUTOR");
  const result = await contributor.run(update, { id: taskIds.open, data: { confidential: true } });
  assert.equal(result.errors, undefined);
  assert.equal((result.data?.updateTask as { task: unknown }).task, null);
  assert.deepEqual(contributor.writes, [taskIds.open]);
});
