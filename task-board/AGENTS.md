# Working on this application

Author workload declarations in `framework-config/`, implementations in `compute/`, native stacks in `cdk-app/lib/app/`, database schema and repositories in `packages/database/`, and the frontend in `client-app/`. Preserve existing construct IDs, deployment names and outputs when changing infrastructure.

Use the app's pinned Node and npm versions. Commit its framework archive, lockfile, input declarations, safe templates and tracked generated contracts. Use the app's generated-contract and Prisma commands to refresh projections. Keep private input values, sessions, lookup caches, development logs and deployment state local.

For cross-workload changes, follow the [feature procedure](node_modules/aws-studio/docs/playbooks/feature-build.md). For data changes, use the [contract procedure](node_modules/aws-studio/docs/playbooks/typed-contract-propagation.md). Exercise the neighboring tests and the public API schema. Run `npm run verify` for the full application gate and report pending receipt checks by stage. Live database writes, deployments, AWS calls and receipt renewal require explicit authorization.

Keep changes to framework versions and vendored archives explicit and reviewed.
