import { z } from "zod";

/**
 * Task commands on the demo board. Each one is put to the Access Graph first;
 * a refusal answers 403 with the rule's reason, which the UI shows as-is.
 */
const TaskStatusSchema = z.enum(["TODO", "IN_PROGRESS", "BLOCKED", "DONE"]);
const TaskPrioritySchema = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);

export const DemoTasksRequestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    title: z.string().trim().min(1).max(200),
    details: z.string().trim().max(2000).optional(),
    priority: TaskPrioritySchema.default("MEDIUM"),
    confidential: z.boolean().default(false),
  }),
  z.object({
    action: z.literal("update"),
    id: z.string().uuid(),
    status: TaskStatusSchema.optional(),
    priority: TaskPrioritySchema.optional(),
    title: z.string().trim().min(1).max(200).optional(),
  }),
  z.object({ action: z.literal("delete"), id: z.string().uuid() }),
]);

export type DemoTasksRequest = z.infer<typeof DemoTasksRequestSchema>;

export const DemoTasksResponseSchema = z.object({
  ok: z.boolean(),
  taskId: z.string().optional(),
  /** On refusal: the Access Graph's decision, for the demo to display. */
  denied: z
    .object({
      code: z.string().optional(),
      reason: z.string().optional(),
      field: z.string().optional(),
      condition: z.string().optional(),
    })
    .optional(),
  error: z.string().optional(),
});

export type DemoTasksResponse = z.infer<typeof DemoTasksResponseSchema>;

export const contract = {
  request: DemoTasksRequestSchema,
  response: DemoTasksResponseSchema,
} as const;
