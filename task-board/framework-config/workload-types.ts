/** Application section types derive from the complete resource catalog. */
import type { inputs } from "./inputs";
import type { stacks } from "./stacks";
import type {
  FrameworkHttp, FrameworkEvents, FrameworkServices, FrameworkTasks,
  FrameworkWebSocket, FrameworkWorkflows, FrameworkTools, FrameworkAgents, FrameworkGateways,
} from "aws-studio/config";

export type HttpSection = FrameworkHttp<typeof inputs & typeof stacks>;
export type WebSocketSection = FrameworkWebSocket<typeof inputs & typeof stacks>;
export type EventsSection = FrameworkEvents<typeof inputs & typeof stacks>;
export type ServicesSection = FrameworkServices<typeof inputs & typeof stacks>;
export type TasksSection = FrameworkTasks<typeof inputs & typeof stacks>;
export type WorkflowsSection = FrameworkWorkflows;
export type ToolsSection = FrameworkTools<typeof inputs & typeof stacks>;
export type AgentsSection = FrameworkAgents<typeof inputs & typeof stacks>;
export type GatewaysSection = FrameworkGateways;
