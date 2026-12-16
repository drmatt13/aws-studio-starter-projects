# Getting started with Task Board

From [AWS Studio](https://github.com/drmatt13/aws-studio), run `npm run studio` and select Task Board to create an independent app. Choose a name and an existing parent directory. Studio creates a new Git repository and assigns a unique deployment identity.

To open this checkout directly, run the following from Studio.

```sh
npm run studio -- --project ../aws-studio-starter-projects/task-board
```

Studio installs missing dependencies on first open. Only open trusted projects because npm runs their install scripts. This app uses Node 24.22.2 and npm 11.19.1. Keep the framework archive under `vendor/` with its matching lockfile.

Run these commands from the application root with the pinned Node and npm toolchain.

```sh
npm ci
npm run lockfile:check
npm run framework:check
npm run dev -- --print
npm run build
npm test
npm run contract:check -- --json
```

Use an approved registry for a fresh install or `npm ci --offline` with a complete cache for this machine. Setup executes the project's install hooks. Supply private values from the approved source in ignored files based on the tracked templates under `cdk-app/`. Use your own scoped AWS identity for authorized operations. Keep locks, the referenced archive, migrations and authored source in Git.

The print command only previews the local Compose command. Starting the integrated local runtime requires Docker and the verified development exports for the project. The [installed development guide](node_modules/aws-studio/docs/DEV-DEPLOYMENT.md) describes those prerequisites. `contract:check` reports pending review with exit 1. Use `npm run verify` for the aggregate app check and document any pending stage.

## First GraphQL review

New projects start with an unreviewed record. Open **GraphQL → Schema → Check again**. Review API behavior, Codegen outputs and client operations in order, accepting only the decisions you have checked. Run `npm run verify` again and commit the app's own review record. Until acceptance the full gate exits 1 even when the executable checks pass. Investigate failed or unavailable checks separately.

Existing v1.0.0 projects keep their original records. Use the same review process for stale evidence. Never replace an existing record with the starter's empty one. Studio 1.0.1 opens the pinned 1.0.0 framework without an upgrade. New projects also retain their creation commit in `aws-studio.starter.json`. This file is optional for older apps.
