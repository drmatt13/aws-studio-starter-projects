import { defineInputs, input, referenceForGraph, resolveInput, type CloudMode } from "aws-studio/config";

/**
 * The local development tooling's settings: what Docker Compose, the local Lambda runner and the
 * development scripts read from cdk-app/.env.dev, rather than what a deployment or a workload reads.
 * The identity-setup profile resolves the development test-account declarations.
 * Host ports a
 * catalog input also reads (the API, WebSocket and tester ports) stay in the catalog.
 */
export const localInputs = () => defineInputs({
  localAwsProfile: input.fromEnv("LOCAL_AWS_PROFILE", { managedBy: "framework" })
    .note("AWS profile for direct Docker Compose runs; blank uses the default profile. npm run dev:containers picks its own with --profile."),
  localAwsRegion: input.fromEnv("LOCAL_AWS_REGION", { managedBy: "framework" })
    .note("AWS region the local containers and invocation runner call."),
  localTestUserEmail: input.fromEnv("LOCAL_TEST_USER_EMAIL", { managedBy: "framework" })
    .default("testuser@example.com")
    .note("Email for the identity-setup profile in the development pool and local database. Set an address you control to exercise email delivery."),
  localTestUserPassword: input.fromEnv("LOCAL_TEST_USER_PASSWORD", { managedBy: "framework" })
    .note("The test account's password, 12 or more characters. Never set in production."),
  localInvocationRunnerHostPort: input.fromEnv("LOCAL_INVOCATION_RUNNER_HOST_PORT", { managedBy: "framework" })
    .note("Host port Docker Compose publishes for the local invocation runner."),
  postgresHostPort: input.fromEnv("POSTGRES_HOST_PORT", { managedBy: "framework" }).note("Host port Docker Compose publishes for local PostgreSQL."),
  pgadminHostPort: input.fromEnv("PGADMIN_HOST_PORT", { managedBy: "framework" }).note("Host port Docker Compose publishes for pgAdmin."),
  localLambdaWarm: input.fromEnv("LOCAL_LAMBDA_WARM", { managedBy: "framework" }).enum("true", "false")
    .note("Keeps warm Node processes in the local servers to cut cold starts; false starts every invocation cold."),
  localLambdaWarmMax: input.fromEnv("LOCAL_LAMBDA_WARM_MAX", { managedBy: "framework" }).note("Warm processes kept at most."),
  localLambdaWarmIdleSeconds: input.fromEnv("LOCAL_LAMBDA_WARM_IDLE_SECONDS", { managedBy: "framework" }).note("Idle seconds before a warm process exits."),
}, { mode: "dev" });

/** Resolve the dev account before the identity-setup profile performs any writes. */
export function localTestAccountInputs(inputs: Readonly<Record<string, string | undefined>>) {
  const { localTestUserEmail, localTestUserPassword } = localInputs();
  const email = resolveInput(referenceForGraph(localTestUserEmail, "dev"), { env: inputs });
  const password = referenceForGraph(localTestUserPassword, "dev");
  return {
    ...inputs,
    LOCAL_TEST_USER_EMAIL: email.state === "supplied" || email.state === "fallback" ? email.value : undefined,
    LOCAL_TEST_USER_PASSWORD: password.absent ? undefined
      : inputs.LOCAL_TEST_USER_PASSWORD?.trim() ? inputs.LOCAL_TEST_USER_PASSWORD : inputs.LOCAL_TEST_USER_PASSWORD_DEFAULT,
  };
}

/**
 * Legacy requirement list for CDK inputs. Studio combines it with the declarations'
 * per-environment requirements and recognizes a supplied default.
 */
export const REQUIRED_FRAMEWORK_INPUTS: Readonly<Record<CloudMode, readonly string[]>> = {
  dev: [
    "USE_COGNITO_CUSTOM_DOMAIN", "SKIP_EMAIL_VERIFICATION", "LOCAL_DEV_URL",
    "LOCAL_AWS_REGION", "LOCAL_TEST_USER_EMAIL", "LOCAL_TEST_USER_PASSWORD",
    "LOCAL_INVOCATION_RUNNER_HOST_PORT", "POSTGRES_HOST_PORT", "PGADMIN_HOST_PORT",
    "LOCAL_LAMBDA_WARM", "LOCAL_LAMBDA_WARM_MAX", "LOCAL_LAMBDA_WARM_IDLE_SECONDS",
  ],
  prod: [
    "USE_FRONTEND_CUSTOM_DOMAIN", "USE_COGNITO_CUSTOM_DOMAIN",
  ],
};
