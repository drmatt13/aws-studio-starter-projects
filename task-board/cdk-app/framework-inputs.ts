import { defineInputs, input, referenceForGraph, resolveInput, type CloudMode } from "aws-studio/config";

import { testUser } from "../framework-config/inputs/test-user";

/** Compose controls. Workload inputs live in the application catalog. */
export const localInputs = () => defineInputs({
  localAwsProfile: input.fromEnv("LOCAL_AWS_PROFILE", { managedBy: "framework" })
    .note("AWS profile for direct Docker Compose runs; blank uses the default profile. npm run dev:containers picks its own with --profile."),
  localAwsRegion: input.fromEnv("LOCAL_AWS_REGION", { managedBy: "framework" })
    .note("AWS region the local containers and invocation runner call."),
  localInvocationRunnerHostPort: input.fromEnv("LOCAL_INVOCATION_RUNNER_HOST_PORT", { managedBy: "framework" })
    .note("Host port Docker Compose publishes for the local invocation runner."),
  postgresHostPort: input.fromEnv("POSTGRES_HOST_PORT", { managedBy: "framework" }).note("Host port Docker Compose publishes for local PostgreSQL."),
  pgadminHostPort: input.fromEnv("PGADMIN_HOST_PORT", { managedBy: "framework" }).note("Host port Docker Compose publishes for pgAdmin."),
  localLambdaWarm: input.fromEnv("LOCAL_LAMBDA_WARM", { managedBy: "framework" }).enum("true", "false")
    .note("Keeps warm Node processes in the local servers to cut cold starts; false starts every invocation cold."),
  localLambdaWarmMax: input.fromEnv("LOCAL_LAMBDA_WARM_MAX", { managedBy: "framework" }).note("Warm processes kept at most."),
  localLambdaWarmIdleSeconds: input.fromEnv("LOCAL_LAMBDA_WARM_IDLE_SECONDS", { managedBy: "framework" }).note("Idle seconds before a warm process exits."),
}, { mode: "dev" });

/** Use the same catalog settings for dev:request and the maintenance CLI. */
export function localTestAccountInputs(inputs: Readonly<Record<string, string | undefined>>) {
  const { email: localTestUserEmail, password: localTestUserPassword } = defineInputs(testUser, { mode: "dev" });
  const email = resolveInput(referenceForGraph(localTestUserEmail, "dev"), { env: inputs });
  const password = resolveInput(referenceForGraph(localTestUserPassword, "dev"), { env: inputs });
  return {
    ...inputs,
    LOCAL_TEST_USER_EMAIL: email.state === "supplied" || email.state === "fallback" ? email.value : undefined,
    LOCAL_TEST_USER_PASSWORD: password.state === "supplied" || password.state === "fallback" ? password.value : undefined,
  };
}

/**
 * Legacy requirement list for CDK inputs. Studio combines it with the declarations'
 * per-environment requirements and recognizes a supplied default.
 */
export const REQUIRED_FRAMEWORK_INPUTS: Readonly<Record<CloudMode, readonly string[]>> = {
  dev: [
    "USE_COGNITO_CUSTOM_DOMAIN", "SKIP_EMAIL_VERIFICATION", "LOCAL_DEV_URL",
    "LOCAL_AWS_REGION",
    "LOCAL_INVOCATION_RUNNER_HOST_PORT", "POSTGRES_HOST_PORT", "PGADMIN_HOST_PORT",
    "LOCAL_LAMBDA_WARM", "LOCAL_LAMBDA_WARM_MAX", "LOCAL_LAMBDA_WARM_IDLE_SECONDS",
  ],
  prod: [
    "USE_FRONTEND_CUSTOM_DOMAIN", "USE_COGNITO_CUSTOM_DOMAIN",
  ],
};
