# Maintaining the public starter catalog

Each top-level app is a standalone downstream project. Read its AGENTS.md before editing it. Keep history outside the starter folders, including the original Task Board review record under `history/v1.0.0/`. Never copy approval from one application to another.

## Engineering rules

- Implement reusable requirements in AWS Studio or its framework. Keep domain behavior and deployment choices with the app. Feed improvements back into every affected example, regression test and guide.
- Document how an existing, customized app adopts each downstream change. Update through the supported installer or a reviewed migration. Test the path from supported older pins, including skipped releases. Keep host, framework, app and protocol versions independent.
- Preserve local edits, data and infrastructure identities. Prove repeatability, stale-plan rejection and recovery before shipping a migration. An unknown baseline or conflicting change requires a visible decision. Prefer deterministic changes. Use the Studio agent only for authorized, isolated reconciliation. Validate the result independently and approve the exact diff.
- Qualify every listed template before merging to main. Check public paths, metadata, clean installation, both Studio snapshots, workspace tests and all contract checks. Empty review decisions are expected in a template. A failed check, stale proof or imported decision blocks qualification.
- Maintain immutable release fixtures. Exercise the supported applications against the Studio candidate before publishing. Report actual CI results and any untested host or migration. No deployment, receipt acceptance, public push, tag or publication without explicit authorization.
