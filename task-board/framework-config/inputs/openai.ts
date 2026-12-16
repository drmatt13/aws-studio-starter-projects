import { input } from "aws-studio/config";

export const openaiApiKey = input.secret("OPENAI_API_KEY", {
  tags: { area: "examples" },
});
