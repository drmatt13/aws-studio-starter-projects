import type { TaskRecord } from "@repo/database";
import { visibleGraphQLRows, withGraphQLAccessMutation } from "aws-studio/graphql/access";
import { z } from "zod";
import { rolePolicies } from "../../../../packages/api-contract/src/generated/access-policy";
import { requireCurrentUserId } from "../graphql-context";
import { builder } from "./builder";
import { badUserInput, invalidPayload, notFound } from "./errors";

const TaskStatus = builder.enumType("TaskStatus", { values: rolePolicies.TaskStatus.values });
const TaskPriority = builder.enumType("TaskPriority", { values: rolePolicies.TaskPriority.values });
const uuid = z.uuid();

function taskId(value: string) {
  if (!uuid.safeParse(value).success) throw badUserInput("Invalid project or task id");
  return value;
}

const Task = builder.objectRef<TaskRecord>("Task").implement({
  access: { model: "Task" },
  fields: (t) => ({
    id: t.exposeID("id"),
    projectId: t.exposeID("projectId"),
    title: t.exposeString("title"),
    details: t.exposeString("details", { nullable: true }),
    status: t.field({ type: TaskStatus, resolve: (task) => task.status }),
    priority: t.field({ type: TaskPriority, resolve: (task) => task.priority }),
    confidential: t.exposeBoolean("confidential"),
    completedAt: t.exposeString("completedAt", { nullable: true }),
    createdAt: t.exposeString("createdAt"),
    updatedAt: t.exposeString("updatedAt"),
  }),
});

builder.queryField("tasks", (t) => t.field({
  type: [Task],
  args: {
    projectId: t.arg.id({ required: true }),
    offset: t.arg.int(),
    limit: t.arg.int(),
  },
  access: { page: ({ offset, limit }) => ({ offset: offset ?? 0, limit: Math.min(limit ?? 25, 100) }) },
  resolve: (_parent, { projectId }, context) => context.database.taskPolicy.listByProject(taskId(projectId)),
}));

builder.queryField("taskCount", (t) => t.int({
  args: { projectId: t.arg.id({ required: true }) },
  resolve: async (_parent, { projectId }, context) => {
    const candidates = await context.database.taskPolicy.listByProject(taskId(projectId));
    return (await visibleGraphQLRows(context.access, "Task", candidates)).length;
  },
}));

const UpdateTaskInput = builder.inputType("UpdateTaskInput", {
  fields: (t) => ({
    title: t.string(),
    details: t.string(),
    status: t.field({ type: TaskStatus }),
    priority: t.field({ type: TaskPriority }),
    confidential: t.boolean(),
  }),
});

const UpdateTask = z.strictObject({
  title: z.string().trim().min(1).max(200).optional(),
  details: z.string().trim().max(4000).nullable().optional(),
  status: z.enum(rolePolicies.TaskStatus.values).optional(),
  priority: z.enum(rolePolicies.TaskPriority.values).optional(),
  confidential: z.boolean().optional(),
});

const UpdateTaskPayload = builder.objectRef<{ task: TaskRecord }>("UpdateTaskPayload").implement({
  fields: (t) => ({
    task: t.field({ type: Task, nullable: true, resolve: (payload) => payload.task }),
  }),
});

builder.mutationField("updateTask", (t) => t.field({
  type: UpdateTaskPayload,
  args: {
    projectId: t.arg.id({ required: true }),
    id: t.arg.id({ required: true }),
    data: t.arg({ type: UpdateTaskInput, required: true }),
  },
  access: { model: "Task", verb: "update" },
  resolve: async (_parent, args, context, info) => {
    const parsed = UpdateTask.safeParse(args.data);
    if (!parsed.success) throw invalidPayload("Invalid task payload", parsed.error);
    if (!Object.keys(parsed.data).length) throw badUserInput("No task fields to update");

    const task = await context.database.taskPolicy.updateWithAccess(
      taskId(args.projectId), taskId(args.id), await requireCurrentUserId(context),
      ({ row, runtime, update }) => withGraphQLAccessMutation(context, info, { row, runtime, assigned: parsed.data }, async (data) => {
        const completedAt = data.status === undefined ? undefined
          : data.status === "DONE" ? row.completedAt ?? new Date().toISOString() : null;
        const changed = await update({ ...data, ...(completedAt === undefined ? {} : { completedAt }) });
        if (!changed) throw notFound("Task not found");
        return changed;
      }),
    );
    if (!task) throw notFound("Task not found");
    return { task };
  },
}));
