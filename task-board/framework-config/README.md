# Authoring application configuration

Start at [`../framework.config.ts`](../framework.config.ts), the explicit composition
root for workloads and resource references. It imports inputs, stacks, defaults, networks,
primary database and workload sections. A file becomes part of that model only when it
is imported and composed; placing it in a directory never registers it.

## Where to make a change

| Location | Responsibility and consumer |
| --- | --- |
| `workloads/<kind>.ts` | Literal workload sections composed by the root configuration |
| `workload-types.ts` | Type-only section types specialized to this application's catalog |
| `templates/` | Editable implementation starters used by creation and repair; see [the template guide](templates/README.md) |
| `inputs/index.ts`, `inputs/<concern>.ts` | Explicit `defineInputs` composition of application values, environment inputs and secrets; never their private values |
| `stacks/index.ts`, `stacks/<name>.ts` | Explicit `defineStacks` composition of typed native references and public-member metadata |
| `networks/<id>.ts` | Independently imported VPC declarations, registered in `networks` |
| `private-dns/<id>.ts` | Owned `definePrivateHostedZone` declarations, registered in `privateHostedZones`. The [installed framework guide](../node_modules/aws-studio/docs/FRAMEWORK.md#private-hosted-zones) describes supported targets and local execution limits. |
| `databases/<id>.ts` | Primary PostgreSQL placement and settings; the root `database` selects the declaration |
| `defaults.ts` | Shared Lambda/container settings and database connection-pool defaults |
| `model-providers.ts` | Environment, IAM and requirements shared by agents using `@repo/models` |
| `inputs/sign-in-providers.ts` | Built-in sign-in provider input declarations, composed into the input catalog |
| `auth/sign-in-providers.ts` | Built-in sign-in provider behavior and metadata |
| `auth/additional-providers.ts` | Additional OIDC/SAML providers consumed by application CDK |
| `inputs/deployment.ts` | Domain, mail and retention input declarations, resolved by the installed `aws-studio/cdk/deployment` module |
| `deployment/stateful-resources.ts` | Per-mode retention/reference policy consumed by application CDK |
| `deployment/frontend-release.json` | Authored static client build and publication policy. The private MVP uses the separately approved manual publish procedure for the selected target. |
| `client-environment.ts` | Public browser-variable recipes interpreted by the output exporter |
| `studio/descriptions.ts` | Optional Studio graph/inspector documentation; no infrastructure effect |

The root configuration composes the workload/resource model, not every application
setting. Federation and lifecycle policy have explicit CDK consumers; client recipes and
publication policy have their own tooling consumers. Native AWS constructors stay under
`cdk-app/lib/app/`, shared factories in the app's installed `aws-studio/cdk/*` modules, and stack ordering
in `cdk-app/lib/application.ts`. `cdk-app/bin/app.ts` resolves the deployment before loading
that assembly. Deployment targets remain in `cdk-app/cdk.json`.

Keep authentication metadata separate from its inputs and import each directly: the input catalog imports
built-in sign-in declarations, while additional OIDC providers can reference catalog secrets.
Combining those responsibilities into a barrel would introduce a catalog import cycle.

## Add or modify a workload

| Kind | Module | Declaration key | Implementation directory |
| --- | --- | --- | --- |
| HTTP Lambda | `workloads/http.ts` | Public URL path | `compute/http/<id>` |
| WebSocket Lambda | `workloads/websocket.ts` | API Gateway route key | `compute/websocket/<id>` |
| Event Lambda | `workloads/events.ts` | Stable target ID | Defaults to `compute/events/<id>` |
| ECS service | `workloads/services.ts` | Public URL mount | `compute/services/<id>` |
| Background ECS task | `workloads/tasks.ts` | Stable target ID | Defaults to `compute/tasks/<id>` |
| Workflow | `workloads/workflows.ts` | Stable target ID | Graph declaration; no implementation directory |
| HTTP or WebSocket gateway | [`workloads/api-gateways.ts`](workloads/api-gateways.ts) | Stable gateway ID | Gateway settings and route relationships |
| AgentCore gateway | `workloads/gateways.ts` | Stable gateway ID | Tool registration; no implementation directory |
| Agent tool | `workloads/tools.ts` | Stable target ID | Defaults to `compute/tools/<id>` |
| Agent | `workloads/agents.ts` | Stable target ID | Defaults to `compute/agents/<id>` at the repository root |

Add the implementation, then a literal entry using `satisfies HttpSection` (or the matching
type) imported with `import type` from `../workload-types`. Each canonical kind module is
already registered in the root. Declare environment, database access, permissions and
deployment policy beside the workload. A tool is a Node ZIP Lambda; an agent delegates
database work to a tool rather than declaring database access itself. Agents select ordered gateway IDs; gateways select tool IDs and may be shared or empty.

If a section grows too large, split it into smaller literal modules and import them
explicitly into its root array, for example `http: [http, reportingHttp]`. Arrays retain
duplicate declarations for diagnostics; an object spread could silently erase one.
Spreads inside an entry, such as reusable environment mappings, remain supported.
Use tags such as `area: "auth"` to organize concerns across workload kinds.

The reference app declares `http` and `websocket` as its default gateways. Existing
HTTP Lambda routes and service mounts use `http`, and existing WebSocket route keys
use `websocket`. These keys preserve the original CDK stack identities and outputs.
The HTTP gateway's Cognito authorizer links the native pool ID and app client ID from
[`stacks.cognito`](stacks/cognito.ts). The WebSocket connection authorizer stays on
the [`$connect` route](workloads/websocket.ts).

With a framework release that supports editable API gateways, create another gateway
with a unique ID in Studio, then attach a function of the matching category. Select
an HTTP path and method or a WebSocket route key when attaching. To keep a Lambda
without an API route, leave its gateway empty. The gateway inspector adds and removes
routes through the normal review and apply flow. In development, named HTTP gateways
use `/__gateway/<id>/<path>` on the local API origin. Named WebSocket gateways use
`/__gateway/<id>` on the local WebSocket origin.

`directory` uses forward slashes relative to the repository, starting with `compute/`
and never a leading slash. Every kind, including agents, uses the same resolver;
real paths and the nearest existing ancestor of a missing target must stay inside compute.
HTTP/service target IDs default to directory basenames; other section keys are target
IDs. Public paths, target IDs, catalog names and deployed construct IDs are distinct:
preserve the existing identity fields when moving or renaming source.

After editing declarations, run `npm run framework:generate` and `npm run verify` from
the repository root, then exercise the relevant local behavior. Infrastructure changes
also need both synth modes as described in the [installed framework guide](../node_modules/aws-studio/docs/FRAMEWORK.md#generated-contracts-and-verification).

## Resources, configuration and permissions

`inputs/index.ts` composes `defineInputs({ ... })`; `stacks/index.ts` composes
`defineStacks({ ... })`. Workloads import the relevant catalog directly, avoiding a cycle
through the root. `framework.resources` is derived for framework consumers; do not author it.
`stack<T>()` exposes a native stack's public constructs, strings and secrets
without constructing it. Instantiate the stack in application CDK and end its constructor
with `linkResources(this, stacks.<name>)`. A catalog entry alone deploys nothing.

Reference native string attributes in `environment`; request native grants in
`cloud.bindings`. Knowing a resource's address grants no permission. `runsTask`,
`startsWorkflow` and `invokesAgent` declare invocation capabilities, supplying both
descriptors and the required cloud permissions. Workflows derive their permissions from
their graph rather than a second dependency list. `database: true` supplies the selected
database capability and connection policy; each consumer still imports its VPC explicitly.

Declare inputs with `input.fromEnv("NAME")`, secrets with `input.secret("NAME")`,
and source-owned public values with `input.value(...)`. Register those exports in the
catalog. Author private values only in the selected target's input file, conventionally
`cdk-app/.env.dev` or `.env.prod`, and document new environment inputs in the templates.
`OPENAI_API_KEY` is optional when the reference app uses a different model provider.
Agents using `modelProviders` require the key in the selected target's input file when
`MODEL_PROVIDER=openai`, in development and production.

Deliver a secret's `.arn` to a Lambda or agent that reads it, or its `.value` to a
container's `secrets`. Native stack secrets also offer `.field("key")`. The separately
authorized `deploy:resources` command uploads authored secrets; generation and synth do not.

| Setting | Precedence / source of truth |
| --- | --- |
| Lambda compute | Framework defaults → section defaults → entry override; VPC references and concurrency counts are not inherited |
| Container architecture/subnet | Container defaults → entry's `cloud` override |
| Environment-linked public input | Explicit CDK context → selected input file → declared default; local execution reads its input file without a CDK context reader |
| Standalone `input.value` | Source declaration only; no environment/context override |
| Database infrastructure | Explicit CDK context → selected input file's `DATABASE_*` override → declaration `settingsInputs` mappings → declaration `settings` → framework defaults |
| Stateful retention | Per-resource policy → shared `RETAIN_STATEFUL_RESOURCES` fallback |

The starter's `inputs/database.ts` declares optional production `APP_DB_*` inputs
for capacity, backups, maintenance windows, availability, replicas, Proxy, and
logs. `databases/application.ts` maps them to RDS with `settingsInputs` and holds
the inline fallbacks. The production input template lists each variable. A missing
or blank value uses its inline or framework fallback. The declaration holds
engine version, upgrade policy, and immediate-apply policy for source review.

Inspect the declaration and its input mappings to see what each setting controls.
Use reviewed inspector edits only for the modes enabled in the qualified Studio installation. Keep production DB preview restricted while the host can execute the project's resolver. Validate the specific target's input file before approving deployment. Existing `DATABASE_*` overrides and matching CDK context
keep precedence. When moving an existing target to `APP_DB_*`, compare the
resolved settings before removing its legacy entry. Root `.env`, local resource
manifests, and client `.env.*.local` files are generated outputs.

To preserve a running writer and its network, review the `"retain"` policy in `deployment/stateful-resources.ts`, the actual deployed DB and the proposed change set. A source edit alone cannot change retention on a running stack. Any deployment, data operation or teardown needs separate target-specific approval and an established recovery procedure.

## Execution lanes and deployment modes

`local` and `cloud` describe where a workload may run. `dev` and `prod` select the graph
being built and the input policy it reads. `deploy: "cloud-only"` therefore does not mean
production-only: enabled event Lambdas also run in development AWS infrastructure.

| Policy | Local execution | Development AWS graph | Production AWS graph |
| --- | --- | --- | --- |
| `"both"` | Enabled | Event Lambdas | Enabled workloads |
| `"local-only"` | Enabled | Omitted | Omitted |
| `"cloud-only"` | Disabled | Event Lambdas | Enabled workloads |
| `"none"` | Disabled | Omitted | Omitted |

Gateways have independent deployment settings, defaulting to `both`. Tools inherit the union of their gateways' lanes unless explicitly overridden. Conditional
policies gate both lanes with a declared input. To disable a worker in development while
keeping production enabled, use the existing mode-aware input API:

```ts
// inputs/billing.ts; also import/register this export in inputs/index.ts
export const billingWorkerEnabled = input
  .value({ dev: "false", prod: "true" })
  .enum("true", "false");

// Inside the billing-worker entry in workloads/events.ts
deploy: { when: { resource: inputs.billingWorkerEnabled, equals: "true" } },
```

Use `input.fromEnv("BILLING_WORKER_ENABLED").enum("true", "false")` with
`.default({ dev: "false", prod: "true" })` when operators should be able to override
the choice.
An invocation caller must remain compatible with its destination's lanes and condition.

`cloud` includes deployed infrastructure settings and declared capabilities whose local
counterparts preserve application behavior. Local execution consumes invocation bindings,
requirements, image architecture/build settings and agent session lifetime settings.
IAM grants, VPC routing, load balancers and Lambda reserved/provisioned concurrency are
AWS concerns; the local runtime does not emulate their enforcement.

See the [installed framework guide](../node_modules/aws-studio/docs/FRAMEWORK.md) for declaration semantics and [typed workload sections](workload-types.ts) for the source shapes in this app. The TypeScript declarations remain
the application interface whether or not Studio is running.
