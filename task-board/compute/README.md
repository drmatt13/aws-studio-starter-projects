# Application implementations

This workspace holds executable application code. Declare each workload explicitly in
[`framework-config/workloads/`](../framework-config/workloads/), then point its `directory`
at a repository-relative path such as `compute/http/sign-in`. Creating a folder alone
does not register a workload.

| Folder | Implementation |
| --- | --- |
| `http/<id>/` | HTTP Lambda handlers |
| `websocket/<id>/` | WebSocket handlers and authorizers |
| `events/<id>/` | Event Lambda handlers |
| `tools/<id>/` | Agent tool handlers and contracts |
| `services/<id>/` | Long-running container services |
| `tasks/<id>/` | Run-to-completion container tasks |
| `agents/<id>/` | Agent handlers |

Ordinary Lambda handlers can use this workspace's dependencies and shared TypeScript
configuration without a separate manifest. Existing child workspaces retain their own
dependencies, scripts and compiler settings. Add a child `package.json` when an
implementation needs its own dependency or build boundary; the root workspace manifest
includes `compute/*/*`.

Workload IDs, public routes and deployed construct IDs are independent of folder names.
Preserve their explicit declarations when moving code. Shared implementations can be
referenced by more than one compatible workload. All implementation paths must remain
inside `compute/`, including after resolving filesystem links.

Use npm workspaces from the repository root. After declaration changes, run
`npm run framework:generate` and `npm run verify`. See the
[installed framework guide](../node_modules/aws-studio/docs/FRAMEWORK.md) for artifact requirements, local execution and
infrastructure synthesis.
