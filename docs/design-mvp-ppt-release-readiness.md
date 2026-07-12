# PPT MVP Release Readiness

Status: feature branch published; not integrated or deployed.

## Delivered scope

`feature/design-mvp-ppt` contains M0 through M4, including persistent Design Runs, the O1 audit/protection boundary, PPT Studio, and local M4 acceptance. The authoritative evidence is the Task Packet and Gate Report pair under `tasks/` and `audits/`.

M4 evidence checkpoint: `51b506e2129a4366f69b025dca3eb053c918b216`.
Current published release candidate: `origin/feature/design-mvp-ppt`; release verification requires it to resolve to the local feature HEAD.
Base main: `47705e907b505eb7d0362c9a9fb66bb4d89915ca`.

## Publication decision

Publish the complete feature history to `origin/feature/design-mvp-ppt`; retain commits and evidence rather than rewriting/squashing before review. A later PR may use squash merge while the remote feature branch preserves audit traceability.

Do not merge in `D:\ai淘龙-ai-src`: local `main` contains unrelated dirty user work. Use a fresh integration worktree based on `origin/main` after publication.

## Release checks

- Task Packets and Gate Reports M0, M1A, M1B, M2A, M2B, M3A, O1A, O1B, M3B, M4 exist.
- M3B focused web and daemon contract tests passed; M4 deterministic fixture/PPTX XML/preview checks passed.
- `git diff --check` is required before publication.
- Known non-release blockers: root guard has 11 pre-existing residual JavaScript files; full web typecheck has pre-existing unrelated errors; Playwright screenshot smoke requires a browser/CI runner; PowerPoint/WPS open/edit requires a human checklist result.

## Staging and production boundary

Before any server action, obtain and record: deployment topology, target host/environment, current release commit, service manager, data directory, SQLite backup path, reverse-proxy SSE settings, migration/rollback window, retention approval, and Langfuse decision.

Production deployment, service restart, real database migration/write, credential access, provider calls, and any paid remote activity require an explicit environment-specific GO. No release document grants those actions.

## Rollback

Before integration: abandon the integration worktree; feature branch and dirty main are untouched.

After staging migration: use the separately approved database backup and release rollback runbook; never delete SQLite tables/data as a shortcut.
