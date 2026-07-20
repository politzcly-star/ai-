# Task Packet: Word MVP

Task ID: WORD-MVP
Status: FROZEN - delegated Human GO received 2026-07-20
Goal: Add a modular-monolith Word project type that creates a minimal usable document as both an in-platform HTML preview and a valid downloadable DOCX.

## S-level and route

S4 formal module delivery: frozen packet -> scoped implementation -> native verification -> focused repair -> independent read-only Luna review -> Gate Report. Final product acceptance remains with the source task/Human.

## Acceptance

- Existing new-project, project-list, and file-viewer flows expose a clear Word entry and project type. It accepts at least a project name and requirement.
- A successful task persists two associated artifacts: an in-platform HTML preview and a non-empty DOCX whose OOXML/ZIP structure is valid.
- Minimal document content includes a title, short summary, and at least two body sections.
- Project list/details/status/file name/MIME/download are correct; desktop and 390x844 entry paths neither overflow horizontally nor prevent submission.
- Failure is explicit and never persists a fake-success artifact. If the reused task path charges points, it preserves its atomic charge/refund semantics with tests.
- Existing PPT, image, web, and Dashboard projects remain compatible through focused regression coverage.

## Non-goals

No PDF, table of contents, headers/footers, complex tables/pagination/templates/advanced typography/content-quality work; no public link; no web/prototype/video implementation; no deployment/restart/Nginx/Docker/production database mutation; no push/PR; no provider/paid call; no secret access; no schema migration.

## Compatibility

Reuse shared project/task/artifact/storage/FileViewer and, where applicable, existing billing semantics. Preserve old project metadata and artifact behavior. Word must be identifiable without scattering Word conditionals through PPT/Dashboard modules. A lightweight registry seam is sufficient for future module types.

## Authorization boundary

Local source, focused tests, local non-secret evidence, documentation, one focused local commit chain, and independent read-only review in `D:\taolong-ai-worktrees\ppt-clean-geometric`. No production actions, remote writes, secrets, destructive cleanup, database migration/mutation, or paid invocation.

## Assumptions and dirty baseline

- Baseline verified: branch `feature/ppt-clean-geometric`, HEAD `e131f2f` (`docs(audit): close dashboard production gate`).
- `git status --short --branch` was clean at freeze time.
- Dashboard commits `0e17084` and `2f71fc3` are inherited baseline; later docs-only Dashboard closure commits are preserved.
- Existing `jszip` dependency is available in the daemon and may be used to generate/validate DOCX without adding a new dependency.

## Exact allowed reads/changes

- Read source/tests/docs/evidence and package scripts, excluding secret-bearing files.
- Add Word-owned daemon and web modules plus focused sibling-root tests/evals.
- Make minimal registry, creation UI, project/task/artifact route, viewer-label/download, and shared-contract wiring needed to integrate Word.
- Add this packet and `audits/WORD-MVP-gate-report.md`; add only tightly related evidence/docs.

## Forbidden actions

Edits outside this worktree; resetting/reverting inherited content; migrations; production/deployment/push/PR/remote writes; reading or outputting secrets; provider/billing calls; deletion or unrelated Dashboard documentation changes.

## Native verification

Focused Word registration/create/generation/preview/download/failure/refund (if applicable) and legacy regression tests; DOCX structural parse and best-available local open/render validation; web and daemon typecheck/build; mobile layout test/evidence; `git diff --check`; allowed-file/status inspection.

## Independent review requirement

Luna performs an independent read-only post-implementation review. P0/P1 findings require narrow repair and relevant re-verification before PASS.

## Stop conditions

Material scope/authority change; need for schema/database mutation, secrets, paid provider, deployment/production action, or unapproved deletion; or the same concrete blocker after three focused repairs.

Gate Report path: `audits/WORD-MVP-gate-report.md`
