import { applicationVpc } from "../networks/application";
import type { EventsSection } from "../workload-types";
import { stacks } from "../stacks";

/** Events declarations. Tags describe concerns independently of this module. */
export const events = {
  "cognito-pre-signup-trigger": {
    environment: {
      SKIP_EMAIL_VERIFICATION: stacks.cognito.skipEmailVerification,
    },
    cloud: {
      constructId: "CognitoPreSignUpTrigger",
      access: [
        {
          actions: [
            "cognito-idp:AdminLinkProviderForUser",
            "cognito-idp:ListUsers",
            "cognito-idp:ListIdentityProviders",
          ],
          resources: [
            stacks.cognito.userPool.userPoolArn,
          ],
        },
      ],
    },
    tags: { area: "auth" },
  },
  "cognito-custom-message": {
    environment: { FRONTEND_URL: stacks.cognito.frontendUrl },
    tags: { area: "auth" },
  },
  "cognito-pre-token-generation": {
    tags: { area: "auth" },
  },
  "cognito-post-confirmation-trigger": {
    memorySize: 512,
    timeoutSeconds: 30,
    bundling: { sourceMap: false },
    localReplay: true,
    vpc: applicationVpc,
    // Cognito waits at most five seconds for the trigger, including cold start and SQL.
    database: { pool: { maxConnections: 1, connectionTimeoutMs: 1_000 } },
    tags: { area: "auth" },
  },

  /**
   * The validation step for the frontend's workflow.
   *
   * Declared here rather than under a handler section of its own: Step Functions
   * is one more native invoker of an ordinary event Lambda.
   *
   * No `localReplay`: a capture-and-return path cannot substitute for the
   * synchronous result the next state reads.
   */

  "invocation-test-step": {
    timeoutSeconds: 10,
    tags: { area: "workflows" },
  },
} satisfies EventsSection;
