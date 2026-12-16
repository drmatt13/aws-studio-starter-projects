import { internalPrivateZone } from "./framework-config/private-dns/internal";
import { defineFrameworkConfig } from "aws-studio/config";
import { defaults } from "./framework-config/defaults";
import { inputs } from "./framework-config/inputs";
import { stacks } from "./framework-config/stacks";
import { applicationVpc } from "./framework-config/networks/application";
import { applicationDatabase } from "./framework-config/databases/application";
import { http } from "./framework-config/workloads/http";
import { webSocket } from "./framework-config/workloads/websocket";
import { events } from "./framework-config/workloads/events";
import { customResources } from "./framework-config/workloads/custom-resources";
import { services } from "./framework-config/workloads/services";
import { tasks } from "./framework-config/workloads/tasks";
import { workflows } from "./framework-config/workloads/workflows";
import { tools } from "./framework-config/workloads/tools";
import { agents } from "./framework-config/workloads/agents";
import { gateways } from "./framework-config/workloads/gateways";
import { apiGateways } from "./framework-config/workloads/api-gateways";

/**
 * The application's workload and resource composition root.
 *
 * This file composes rather than declares. Each workload kind has one readable
 * module under `framework-config/workloads/`; tags describe concerns across kinds.
 * A growing section may explicitly compose smaller modules. Arrays merge in the order
 * written, and a key declared by two modules is an error naming both — which is
 * why sections compose as an array here and never as an object spread.
 *
 * Inputs and typed stack references have separate composition roots. Workload
 * modules import those catalogs directly, avoiding a cycle through this file.
 *
 * Federation/lifecycle policy, client environment recipes and optional Studio
 * metadata have explicit secondary consumers; framework-config/README.md maps
 * those entry points. Native resource construction and stack ordering stay in CDK.
 */

export { inputs } from "./framework-config/inputs";
export { stacks } from "./framework-config/stacks";

const framework = defineFrameworkConfig({
  inputs,
  stacks,
  defaults,
  networks: [applicationVpc],
  // What a workload reaches by declaring database: true. Built only by a
  // production deployment; locally, the Compose Postgres stands in for it.
  database: applicationDatabase,
  // What a workload's userPool: true is handed, as USER_POOL_ID and
  // USER_POOL_CLIENT_ID, and what an auth: true tool or agent verifies its
  // caller against. The default HTTP gateway links the same pool in apiGateways.
  userPool: {
    userPoolId: stacks.cognito.userPool.userPoolId,
    userPoolClientId: stacks.cognito.userPoolClient.userPoolClientId,
  },
  http: [http],
  webSocket: [webSocket],
  events: [events],
  customResources: [customResources],
  services: [services],
  tasks: [tasks],
  workflows: [workflows],
  tools: [tools],
  agents: [agents],
  gateways: [gateways],
  apiGateways,
  privateHostedZones: [internalPrivateZone],
});

export default framework;
