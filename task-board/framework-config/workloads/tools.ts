import type { ToolsSection } from "../workload-types";

/** Tools declarations. Tags describe concerns independently of this module. */
export const tools = {
  /** Lambda tools exposed through the example agent's Gateway. */

  "add-numbers": {
    directory: "compute/tools/add-numbers",
    tags: { area: "examples" },
  },
  "multiply-numbers": {
    directory: "compute/tools/multiply-numbers",
    tags: { area: "examples" },
  },
} satisfies ToolsSection;
