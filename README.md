# AWS Studio starter projects

Run `npm run studio` from [AWS Studio](https://github.com/drmatt13/aws-studio) and select an app. Choose a project name and parent directory. Studio installs dependencies, initializes Git and opens the new project with its own deployment identity. Only select apps you trust because setup runs their npm scripts.

## Available starters

| Starter | What's included |
| --- | --- |
| [Task Board](task-board/) | React, user authentication, GraphQL, PostgreSQL, AWS workloads and CDK infrastructure |

[Task Board quick start](task-board/QUICKSTART.md) · [License](task-board/LICENSE)

## Add a starter

1. Put the complete app in a new top-level folder with a lowercase, hyphenated name. Include the runtime pins, lockfile, single vendored framework archive, generated contracts, input templates and license. Omit installed dependencies, private inputs, caches and deployment targets.
2. Add an entry to [starters.json](starters.json) following Task Board's example. Give it a unique ID and directory, a display name, a short description, the minimum compatible Studio version and the framework protocol.
3. Test a clean install and both Studio snapshots. Review the app and its install scripts before merging. The interactive picker reads the latest main branch and uses the same commit for the selection and the files it installs. The bundled offline default is updated separately when packaging Studio.

## Before merging

The live picker follows main. Require the **Qualify starter catalog** check on pull requests and restrict direct pushes. The workflow uses the oldest supported Studio checkout to read the candidate commit with the real picker, validate its framework and run each listed app in a temporary directory. Advance the compatibility matrix deliberately when adding a newer minimum. The pinned Studio release workflow independently tests the selected starter and retained historical applications.

Task Board ships an empty version 3 review record produced by the framework's init command. The old receipt is preserved under [history](history/v1.0.0/task-board.graphql-chain.review.json). Template qualification requires passing executable checks and an explicit pending review state. An application owner must review their own source. See [first launch](task-board/QUICKSTART.md). Do not use the template exception in application CI.
