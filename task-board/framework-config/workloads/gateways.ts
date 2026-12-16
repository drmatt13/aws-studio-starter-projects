import type { GatewaysSection } from "../workload-types";

/** AgentCore MCP APIs and their Lambda tool targets. */
export const gateways = {
  "example-gateway": {
    tools: ["add-numbers","multiply-numbers"],
    deploy: "both",
    // Preserve the existing deployed Gateway and target identities.
    cloud: { constructId: "ExampleAgent" },
    tags: { area: "examples" },
  },
} satisfies GatewaysSection;
