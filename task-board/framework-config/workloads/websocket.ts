import type { WebSocketSection } from "../workload-types";
import { inputs } from "../inputs";

/** WebSocket declarations. Tags describe concerns independently of this module. */
export const webSocket = {
  $connect: {
    directory: "compute/websocket/ws-connect-route",
    deploy: { when: { resource: inputs.enableWebSocketApi, equals: "true" } },
    cloud: {
      constructId: "ConnectRouteFunction",
      outputs: { arn: { id: "ConnectRouteFunctionArn" } },
    },
    authorizer: {
      directory: "compute/websocket/ws-authorizer",
      deploy: { when: { resource: inputs.enableWebSocketApi, equals: "true" } },
      userPool: true,
      cloud: {
        constructId: "AuthorizerFunction",
        outputs: { arn: { id: "AuthorizerFunctionArn" } },
      },
      tags: { area: "realtime" },
    },
    tags: { area: "realtime" },
  },
  $default: {
    directory: "compute/websocket/ws-default-route",
    deploy: { when: { resource: inputs.enableWebSocketApi, equals: "true" } },
    cloud: {
      constructId: "DefaultRouteFunction",
      outputs: { arn: { id: "DefaultRouteFunctionArn" } },
    },
    tags: { area: "realtime" },
  },
  $disconnect: {
    directory: "compute/websocket/ws-disconnect-route",
    deploy: { when: { resource: inputs.enableWebSocketApi, equals: "true" } },
    timeoutSeconds: 10,
    cloud: {
      constructId: "DisconnectRouteFunction",
      outputs: { arn: { id: "DisconnectRouteFunctionArn" } },
    },
    tags: { area: "realtime" },
  },
  customAction: {
    directory: "compute/websocket/ws-custom-action-route",
    deploy: { when: { resource: inputs.enableWebSocketApi, equals: "true" } },
    cloud: {
      constructId: "CustomActionRouteFunction",
      outputs: { arn: { id: "CustomActionRouteFunctionArn" } },
    },
    tags: { area: "realtime" },
  },
} satisfies WebSocketSection;
