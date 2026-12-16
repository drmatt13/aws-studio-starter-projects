# Implementation starters

These application-owned templates are the source for Studio's **Add to application**
and **Implementation → Repair** actions. Edit them here to change the next starter.
Studio reads them at review time; no restart or framework rebuild is needed.
Existing implementations remain ordinary source files after creation.

Each template has a `template.json` manifest and a `files/` directory mirroring its
destination implementation folder. `files/src/index.ts.template`, for example, becomes
`src/index.ts`. Keep the `.template` suffix: starter source is not an active declaration,
TypeScript project or npm workspace. Keep helper files under `files/` too.

| Template | Behavior |
| --- | --- |
| `lambda/event` | Default event handler, with `withLocalReplay`; declaration has `localReplay: true` |
| `lambda/event-result` | Synchronous input/result handler, including workflow steps; replay is off |
| `lambda/http` / `lambda/http-authenticated` | Typed HTTP handler; authenticated form uses the existing session wrapper |
| `lambda/websocket` | Typed API Gateway WebSocket handler |
| `lambda/python` | Conventional unauthenticated Python ZIP repair |
| `container-service` | TypeScript HTTP service, `/health`, workspace scripts, build and Dockerfile |
| `container-task` | TypeScript task reading `FRAMEWORK_TASK_INPUT`, exiting zero on success |
| `agent/respond` | Zod request/response contract and deterministic echo; no model provider required |
| `agent/model` | Existing shared-model starter and bounded tool loop |
| `tool/public` / `tool/authenticated` | Adjacent Zod contract and the matching tool wrapper |
| `container-*/legacy-javascript` | Repair compatibility for existing `index.mjs` implementations |

## Editing a starter

Change the code in its `files/` directory, then create the workload and review its
proposed files. The renderer copies every supported `.template` file under `files/`,
including nested folders. It never runs template hooks. Supported files are TypeScript,
JavaScript, JSON, Python, Markdown, text and `Dockerfile`; authored environment files and
generated framework/Compose artifacts do not belong in starters. JSON files use JSON,
without comments. The `{{name}}` syntax is reserved for template tokens.

Only these substitutions are supported:

| Token | Value |
| --- | --- |
| `{{id}}` | Validated stable workload ID; also used in `@repo/<id>` workspace names |
| `{{handler}}` | Validated Lambda export name, normally `lambdaHandler` |
| `{{directory}}` | Validated repository-relative implementation directory, without a leading slash |
| `{{port}}` | Declared container service port |
| `{{healthCheckPath}}` | JSON string literal for the health path; use without surrounding quotes in code |
| `{{version:typescript}}`, `{{version:tsx}}`, `{{version:esbuild}}` | Root development dependency ranges |
| `{{version:@types/node}}`, `{{version:zod}}` | Framework dependency ranges |
| `{{version:@langchain/core}}` | Shared model package's dependency range |

Unknown tokens, linked files, invalid manifests and missing required entry files fail
review. Add ordinary dependencies to the starter's `package.json.template`; Studio's
existing offline npm 11 lockfile generation must resolve them from the local cache.
Never put private values or secret ARNs in templates. Reference declared resources
through the workload configuration instead.

Manifest `schemaVersion: 1`, `id`, `kind` and `localReplay` describe the framework's
supported template contract. Keep those values when customizing code. A new workload
kind or behavior variant also needs explicit factory and declaration support; dropping
a folder here does not register a workload. The Node-only factory is
[`aws-studio/scaffolding`](../../node_modules/aws-studio/src/scaffolding/index.ts)
in the app's pinned framework.

## Review and repair

Creation proposes files at the selected implementation directory and uses the existing
AST editor to register literal, typed workload declarations. The real generators supply
contracts, Compose and workspace lockfile changes in the same review. Apply saves source;
running containers and deploying AWS remain separate actions.

Review fingerprints the selected manifest, file inventory, contents and dependency
version sources. Adding, removing or editing a selected template file before Apply
requires another review. Completed source transaction records retain its template ID
and fingerprint. Changes to templates for other starters do not change an accepted plan.

Repair uses the same factory and only adds absent files. Existing implementations and
contracts are preserved and checked against the proposed additions. A customized or
streaming agent contract may require restoring its handler in source when it is
incompatible with the response starter. **Use existing code** registers and validates
the actual implementation without reading or copying starter templates.

Local replay requires both its declaration flag and its handler wrapper. Turn it off
for functions whose callers need a synchronous result. Current SQS/DynamoDB trigger
adapters and most Cognito hooks do not support replay; templates retain those policies.
The replay starter returns the event so supported Cognito post-confirmation calls also
receive their required event response outside the capture lane.

Run `npm run verify` after template edits and exercise the selected template through actual creation or repair in a disposable application. The platform maintainer owns the broader template-rendering and Studio suites. Record Docker packaging and CDK synthesis separately when those paths change.
