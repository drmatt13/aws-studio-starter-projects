import type { AgentsSection } from "../workload-types";
import { modelProviders } from "../model-providers";

/** Agents declarations. Tags describe concerns independently of this module. */
export const agents = {
  /**
   * The AgentCore example: a LangGraph agent with users and a Gateway whose
   * Lambda tools are declared in framework-config/workloads/tools.ts.
   *
   * The tools follow their Gateway's deploy setting. Locally the browser streams
   * from /chat/example with the normal Cognito session, the agent runs in a
   * session process per conversation, and its Gateway is emulated by the
   * invocation runner — tool calls reach the real handlers through the same
   * Lambda executor every other local Lambda uses.
   */

  "example-agent": {
    directory: "compute/agents/example-agent",
    auth: true,
    route: "/chat/example",
    gateways: ["example-gateway"],
    deploy: "both",
    // auth: true is handed framework.config.ts's userPool, which AgentCore and
    // this agent's adapter both verify the caller against.
    environment: {
      // The model: its variables, its IAM and its requirements, shared by
      // every agent built on @repo/models.
      ...modelProviders.environment,
    },
    cloud: {
      access: modelProviders.access,
      requirements: modelProviders.requirements,
    },
    tags: { area: "examples" },
  },
} satisfies AgentsSection;
