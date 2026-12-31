# Task Board

This project contains the React client, workloads, framework declarations, Prisma database and native CDK stacks. The `aws-studio` dependency in [package.json](package.json) pins the checked-in framework archive. That release's compatibility metadata specifies the minimum AWS Studio version.

Use the [quick start](QUICKSTART.md) to initialize a cloned app or create a new independent project, configure private inputs, and run local checks. The application's architecture and conventions are in the installed [framework guide](node_modules/aws-studio/docs/FRAMEWORK.md).

## Task GraphQL sample

With a compatible installed framework, `tasks(projectId, offset, limit)` and
`taskCount(projectId)` expose Tasks to callers with an active project role. Both
use the same Access Graph visibility check before counting or paginating rows.
An owner and a member can have different access depending on the member's role.
`updateTask(projectId, id, data)` locks the caller's membership and the stored
Task for the write. The plugin checks the actual assignments before the update.
If an accepted edit hides the Task from the caller, the payload's `task` is null.

Declare new policy rules in `packages/database/prisma/contract.prisma`, generate
the database contract, bind the Pothos object to its model and regenerate the
GraphQL client. Use the [installed propagation guide](node_modules/aws-studio/docs/playbooks/typed-contract-propagation.md)
for the full verification procedure. Project uses the Access Graph binding and
retains owner predicates on reads and writes. Project mutations use named owner
commands inside the repository transaction. Membership still controls Task and
ProjectMember access for owners and other members.

## Local PostgreSQL and test sign-in

PostgreSQL uses temporary memory. Stopping or replacing the database container
clears local rows. Save any data you need before stopping. Existing Docker volumes
are left detached. There is no automatic capture or restore.

1. Review the development pool and profile. Set LOCAL_TEST_USER_EMAIL and
   LOCAL_TEST_USER_PASSWORD in **Input parameters and secrets → testUser**.
   Studio generates one private password on first file creation. For a manual
   setup, choose a password that meets the pool policy. A development deployment
   supplies the password through its Secrets Manager ARN. Older exports without
   this binding use the same local dev input until the next deployment. After
   binding, deploy and export dev again to publish password changes.
2. Start local compute, then open **seed-test-user** on the Development map.
   In Stack Hooks (**Test Custom Resources**), choose **Create**. Running all
   Create hooks also executes any other enabled handlers.
3. A missing account is created verified without sending mail. Repeat Create
   to seed a fresh database. Existing passwords and rows are left alone.
   Only the explicit identity-setup maintenance profile resets passwords.

### Adopting these changes

Local Postgres runs on tmpfs, set by the installed framework base, so no Compose
override or database volume is needed. A stopped Postgres starts empty. An older
checkout adopts this by saving any required data, updating the framework archive
and lockfile, running npm ci and removing the old tmpfs override. Keep any other
overrides.

pgAdmin no longer starts with local compute. Open it from **Local runtime →
Details → Open pgAdmin** in Studio 1.1.0. On Studio 1.0.0, start local compute, then run
`docker compose --profile pgadmin up --detach --no-deps pgadmin` in the project folder.

Review the local-only declaration, handler and database adapter together.
Keep a configured LOCAL_TEST_USER_PASSWORD. If only the obsolete password default
has a value, transfer it into the single password field before removing the old line.
Regenerate with npm run framework:generate. Recheck the diff and rerun generation
after interruption. Stop on conflicting handlers or customized storage.
