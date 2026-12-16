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
