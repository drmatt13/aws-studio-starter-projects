import { stacks } from "../stacks";

/** API Gateway declarations for the reference app's HTTP and WebSocket routes. */
export const apiGateways = {
  http: {
    protocol: "http",
    authorizer: {
      userPoolId: stacks.cognito.userPool.userPoolId,
      userPoolClientId: stacks.cognito.userPoolClient.userPoolClientId,
    },
  },
  websocket: { protocol: "websocket" },
} as const;
