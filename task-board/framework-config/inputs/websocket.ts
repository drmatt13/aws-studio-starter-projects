import { input } from "aws-studio/config";

export const enableWebSocketApi = input.fromEnv("ENABLE_WEB_SOCKET_API", { tags: { area: "realtime" } }).enum("true", "false").default("true");
