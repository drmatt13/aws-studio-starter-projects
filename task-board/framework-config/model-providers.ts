import type { AgentsSection } from "./workload-types";
import { inputs } from "./inputs";

type Agent = AgentsSection[string];
type AgentCloud = NonNullable<Agent["cloud"]>;

/**
 * What every agent that builds its model with `@repo/models` declares: the
 * variables `getModel()` reads, the IAM its providers call with, and the input
 * the OpenAI provider cannot run without. Spread it beside the agent's own:
 *
 *   environment: { ...modelProviders.environment, SUPPORT_QUEUE_URL: ... },
 *   cloud: { access: modelProviders.access, requirements: modelProviders.requirements },
 *
 * Written once because none of it is a fact about one agent — the providers
 * decide it — and because forgetting it fails late: locally the model is called
 * with your AWS profile, so only the deployed Runtime's first turn finds the
 * missing grant. `cdk-app/test/langgraph-model-providers.test.ts` fails instead
 * for an agent that imports the package without this.
 *
 * An agent on another model overrides one variable after the spread, say
 * `BEDROCK_MODEL_ID: resources.x.supportModelId`, and needs no new permission:
 * the access covers every model, not this default one. Permissions the agent
 * needs for itself are appended: `access: [...modelProviders.access, { ... }]`.
 */
export const modelProviders = {
  environment: {
    MODEL_PROVIDER: inputs.langgraph.modelProvider,
    BEDROCK_MODEL_ID: inputs.langgraph.bedrockModelId,
    BEDROCK_MANTLE_MODEL_ID: inputs.langgraph.bedrockMantleModelId,
    OPENAI_MODEL_ID: inputs.langgraph.openaiModelId,
    // An agent reads its secrets itself: this is the ARN, and declaring it
    // is what grants the Runtime the read.
    OPENAI_API_KEY_SECRET_ARN: inputs.openaiApiKey.arn,
  },
  access: [
    {
      actions: ["bedrock:InvokeModel", "bedrock:InvokeModelWithResponseStream"],
      resources: [
        // The wildcard region is deliberate: global inference profiles such as
        // `global.amazon.nova-2-lite-v1:0` fan out across regions.
        "arn:{partition}:bedrock:*::foundation-model/*",
        "arn:{partition}:bedrock:*:{account}:inference-profile/*",
      ],
    },
    {
      // Mantle uses project permissions, separate from bedrock-runtime's
      // foundation-model and inference-profile permissions above.
      actions: ["bedrock-mantle:CreateInference"],
      resources: ["arn:{partition}:bedrock-mantle:{region}:{account}:project/default"],
    },
    {
      // The Mantle provider authenticates with a short-lived bearer token.
      // This action does not support resource-level permissions.
      actions: ["bedrock-mantle:CallWithBearerToken"],
      resources: ["*"],
    },
  ],
  requirements: [
    {
      when: { resource: inputs.langgraph.modelProvider, equals: "openai" },
      require: [inputs.openaiApiKey],
      message: "The agent reads the key on its first turn and cannot answer without it.",
    },
  ],
} as const satisfies {
  readonly environment: NonNullable<Agent["environment"]>;
  readonly access: NonNullable<AgentCloud["access"]>;
  readonly requirements: NonNullable<AgentCloud["requirements"]>;
};
