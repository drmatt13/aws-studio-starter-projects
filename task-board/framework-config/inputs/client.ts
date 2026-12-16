import { input } from "aws-studio/config";

export const client = {
  apiPort: input.fromEnv("LOCAL_API_DEV_SERVER_HOST_PORT").only("dev").required().default("8080"),
  webSocketPort: input
    .fromEnv("LOCAL_WS_DEV_SERVER_HOST_PORT")
    .only("dev")
    .required()
    .default("8081"),
  studioUrl: input
    .fromEnv("STUDIO_URL")
    .only("dev")
    .required()
    .default("http://127.0.0.1:4590"),
};
