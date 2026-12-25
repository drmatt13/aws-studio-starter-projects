import { defineInputs } from "aws-studio/config";
import { FRAMEWORK_MODE } from "aws-studio/config/source";
import { openaiApiKey } from "./openai";
import { enableWebSocketApi } from "./websocket";
import { testUser } from "./test-user";
import { client } from "./client";
import { database } from "./database";
import { langgraph } from "./langgraph";
import { signInProviders } from "./sign-in-providers";

/** Public inputs consumed by workloads. Keys preserve their binding identities. */
export const inputs = defineInputs({
  openaiApiKey,
  enableWebSocketApi,
  client,
  testUser,
  database,
  langgraph,
  signInProviders,
}, { mode: FRAMEWORK_MODE });
