import { input } from "aws-studio/config";

export const testUser = {
  email: input.fromEnv("LOCAL_TEST_USER_EMAIL").only("dev").required()
    .default("testuser@example.com")
    .note("Email to provision with the development Create stack hook."),
  password: input.secret("LOCAL_TEST_USER_PASSWORD").only("dev")
    .note("Initial password for a new test account. Studio generates one in the private development file."),
};
