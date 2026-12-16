import type { StatefulResourcesConfiguration } from "aws-studio/deploy/stateful-resources";

/** The production database takes a final snapshot on teardown by default.
 * Set its policy to retain to keep the running writer and required dependencies.
 * Omitted policies inherit RETAIN_STATEFUL_RESOURCES from each target's inputs.
 */
export const statefulResources = {
  dev: {},
  prod: { database: { retention: "remove" } },
} satisfies StatefulResourcesConfiguration;
