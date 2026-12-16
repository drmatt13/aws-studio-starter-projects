import { input } from "aws-studio/config";

// Public declarations only. Private values remain in the selected CDK inputs file.
export const signInProviders = {
  googleClientId: input.fromEnv("GOOGLE_CLIENT_ID", { tags: { area: "auth" } }),
  // Formerly `resources.googleClientSecret`: its managed secret keeps that binding.
  googleClientSecret: input.secret("GOOGLE_CLIENT_SECRET", { tags: { area: "auth" }, bindingPath: ["googleClientSecret"] }),
  microsoftClientId: input.fromEnv("MICROSOFT_CLIENT_ID", { tags: { area: "auth" } }),
  microsoftTenantId: input.fromEnv("MICROSOFT_TENANT_ID", { tags: { area: "auth" } }),
  microsoftClientSecret: input.secret("MICROSOFT_CLIENT_SECRET", { tags: { area: "auth" } }),
  metaAppId: input.fromEnv("META_APP_ID", { tags: { area: "auth" } }),
  metaAppSecret: input.secret("META_APP_SECRET", { tags: { area: "auth" } }),
};
