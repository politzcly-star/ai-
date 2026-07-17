# Task Packet: Route B Dashboard MVP

Task ID: ROUTE-B-DASHBOARD-MVP
Status: FROZEN - delegated Human GO received 2026-07-17
Goal: Add a public Dashboard Beta creation path that produces and persists a safe, self-contained, simulated-data HTML dashboard with preview, interaction, and download through the existing project/artifact carriers.

## S-level and route

S4 formal module delivery: frozen packet -> scoped implementation -> native verification -> focused repair -> independent read-only Luna review -> Gate Report. Final product acceptance remains with the source task/Human.

## Acceptance

- A public **Dashboard Beta** entry says it creates an interactive dashboard with simulated data; its form only takes a project name and short natural-language requirement.
- Dashboard has an independent, stable module boundary owning definition, workflow, prompt/output contract, deterministic fixture renderer, handler/route wiring, tests, and evals. Shared auth, project, task, artifact, billing, and audit layers are reused.
- Its generated HTML has no external URL, remote script, CDN, API, upload, connector, or real-data dependency; it contains three KPI cards, trend and category/share visualizations, one working filter/switch, and a prominent simulated-data label.
- The normal authenticated project/artifact path persists, reloads, previews, and downloads the HTML. Failed work is surfaced as an understandable failure and remains retryable through the existing task path; no empty/fake-success artifact is produced.
- Capability registry reflects the actual public Beta closure only after the backend path and tests exist. Existing PPT, image, prototype, template, and FileViewer behavior remains compatible, including cross-user artifact isolation.
- Desktop and mobile visual evidence is captured for the new entry and dashboard preview.

## Non-goals

No Word, video, audio, PPT visual-system changes; no real data source, connector, upload, SQL, BI editor, deployment/public URL, real-time refresh, collaboration, database/schema/infrastructure change, provider/paid invocation, PDF/image export, AI analysis, mobile editor, production operation, push, or remote write.

## Compatibility

Existing project metadata, public creation choices, project listing/loading, artifact manifest/security, preview, download, retry, and A/B authorization semantics remain compatible. Dashboard is separately identifiable as `kind: dashboard`; old projects continue to load unchanged.

## Authorization boundary

Local source, focused tests/evals, documentation/evidence, visual captures, and one local commit in `D:\taolong-ai-worktrees\ppt-clean-geometric` only. Do not read `.env`, credentials, tokens, cookies, or private keys; do not perform paid provider calls, deployment, database mutation, restart, push, or remote write.

## Assumptions and dirty baseline

- Baseline verified: branch `feature/ppt-clean-geometric`, HEAD `55c82c33c350d859a3c04945110251feb3e0a86d` (`55c82c3 fix(platform): close M9 verification gaps`).
- `git status --short --branch` was clean at freeze time.
- M9 Gate is PASS with no open P0/P1; docs/INDEX.md and docs/route-b-capability-maturity.md are the current control plane.
- Production provider generation is intentionally not invoked; deterministic fixture rendering is the authorized test carrier.

## Exact allowed reads/changes

- Read repository source/tests/docs/evidence and package scripts excluding secret-bearing files.
- Add/update `apps/web/src/modules/dashboard/**`, `apps/daemon/src/modules/dashboard/**`, focused web/daemon tests under their sibling `tests/` roots, and `evals/dashboard/**`.
- Make minimal wiring-only changes to shared contracts/types, capability registry, `NewProjectPanel`, app creation state, daemon project/task/artifact route registration, viewer labeling, and corresponding focused tests/styles/i18n where required.
- Add this Packet, `audits/ROUTE-B-DASHBOARD-MVP-gate-report.md`, and updates to `docs/INDEX.md` plus `docs/route-b-capability-maturity.md`.

## Forbidden actions

Any edit outside the target worktree; deletion/reset/checkout of inherited content; all actions outside the authorization boundary; and any change to other Route B modules beyond narrow regression coverage.

## Native verification

Dashboard unit/contract/route/component and equivalent end-to-end persistence/interaction tests; dashboard eval for the self-contained HTML contract; focused existing PPT/image/prototype/FileViewer regressions; contracts, daemon, and web typechecks/builds; Markdown link validation; `git diff --check`; allowed-file/status inspection; reproducible desktop/mobile visual captures.

## Independent review requirement

Luna performs a read-only post-implementation review. Any P0/P1 is repaired and affected checks rerun before the Gate decision.

## Stop conditions

Material contract/authority change; need for secrets, paid provider, database/infrastructure/production mutation, unapproved deletion, or the same concrete focused blocker after three repair attempts.

Gate Report path: `audits/ROUTE-B-DASHBOARD-MVP-gate-report.md`
