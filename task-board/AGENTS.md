# Working on this application

Author workload declarations in `framework-config/`, implementations in `compute/`, native stacks in `cdk-app/lib/app/`, database schema and repositories in `packages/database/`, and the frontend in `client-app/`. Preserve existing construct IDs, deployment names and outputs when changing infrastructure.

Use the app's pinned Node and npm versions. Commit its framework archive, lockfile, input declarations, safe templates and tracked generated contracts. Use the app's generated-contract and Prisma commands to refresh projections. Keep private input values, sessions, lookup caches, development logs and deployment state local.

For cross-workload changes, follow the [feature procedure](node_modules/aws-studio/docs/playbooks/feature-build.md). For data changes, use the [contract procedure](node_modules/aws-studio/docs/playbooks/typed-contract-propagation.md). Exercise the neighboring tests and the public API schema. Run `npm run verify` for the full application gate and report pending receipt checks by stage. Live database writes, deployments, AWS calls and receipt renewal require explicit authorization.

Keep changes to framework versions and vendored archives explicit and reviewed.

## Evolution and support

- Return reusable capabilities to AWS Studio or the pinned framework. Keep product features in this app. Propagate the supported integration to Task Board, other affected starters, docs and tests.
- Every downstream change needs a documented adoption path validated on supported historical apps and a customized checkout. Studio, framework and app versions advance independently. Never infer compatibility or ownership from a version or starter origin alone.
- Plan skipped versions, detect drift, preserve uncommitted work and infrastructure identities, and test repeat application, interruption and recovery. Stop on ambiguity. Offer authorized agent assistance only in an isolated candidate, followed by independent validation and approval of the precise changes.
- A new app owns its GraphQL decisions. Verify the current source and record only explicitly authorized reviews. Treat `aws-studio.starter.json` as creation history. Preserve it on upgrades and never invent it for an existing app.
