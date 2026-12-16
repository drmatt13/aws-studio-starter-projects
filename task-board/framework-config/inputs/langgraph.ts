import { input } from "aws-studio/config";

export const langgraph = {
  modelProvider: input
    .fromEnv("LANGGRAPH_MODEL_PROVIDER", { tags: { area: "examples" } })
    .enum("bedrock-mantle", "bedrock", "openai")
    .default("bedrock-mantle"),
  bedrockModelId: input
    .fromEnv("LANGGRAPH_BEDROCK_MODEL_ID", { tags: { area: "examples" } })
    .default("global.amazon.nova-2-lite-v1:0"),
  bedrockMantleModelId: input
    .fromEnv("LANGGRAPH_BEDROCK_MANTLE_MODEL_ID", {
      tags: { area: "examples" },
    })
    .default("openai.gpt-oss-20b"),
  openaiModelId: input
    .fromEnv("LANGGRAPH_OPENAI_MODEL_ID", { tags: { area: "examples" } })
    .default("gpt-4.1-mini"),
};
