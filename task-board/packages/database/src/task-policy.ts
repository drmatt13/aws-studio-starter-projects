import type { AccessRuntime, TaskRecord, UpdateTaskInput } from "./index.js";
import type { DatabaseClient } from "./client.js";
import { createAccessRepository, createTaskRepository } from "./demo-board.js";

export interface TaskPolicyUpdate {
  readonly row: TaskRecord;
  readonly runtime: AccessRuntime;
  update(input: UpdateTaskInput): Promise<TaskRecord | null>;
}

export function createTaskPolicyRepository(client: DatabaseClient) {
  const tasks = createTaskRepository(client);
  return {
    listByProject: async (projectId: string) => (await tasks.listByProject(projectId))
      .sort((left, right) => left.id.localeCompare(right.id)),

    updateWithAccess: (
      projectId: string,
      id: string,
      viewerId: string,
      authorizeAndUpdate: (update: TaskPolicyUpdate) => Promise<TaskRecord>,
    ): Promise<TaskRecord | null> => client.transaction(async (transaction) => {
      // Lock the membership and row before the policy reads them. A status,
      // role or Task change must wait for this transaction to finish.
      const membership = await transaction.query(client.raw.sql`
        SELECT 1 AS present FROM project_members
        WHERE project_id = ${projectId}::uuid AND user_id = ${viewerId}::uuid
        FOR UPDATE
      `.returnsRow({ present: "pg/int4@1" }).build());
      if (membership.length === 0) return null;

      const locked = await transaction.query(client.raw.sql`
        SELECT 1 AS present FROM tasks
        WHERE id = ${id}::uuid AND project_id = ${projectId}::uuid
        FOR UPDATE
      `.returnsRow({ present: "pg/int4@1" }).build());
      if (locked.length === 0) return null;

      const stored = createTaskRepository(transaction);
      const row = await stored.findInProject(id, projectId);
      if (!row) return null;
      return authorizeAndUpdate({
        row,
        runtime: createAccessRepository(transaction).forRequest(),
        update: (input) => stored.updateInProject(id, projectId, input),
      });
    }),
  };
}
