# Task Packet: Platform history closure and modular-monolith foundation (M9)

Task ID: PLATFORM-HISTORY-CLOSURE-MODULAR-MONOLITH-M9  
Status: FROZEN - Human GO received 2026-07-17  
Goal: Close the approved historical product/documentation gaps before Route B, make public capability claims match real integrated renderers, and introduce a thin capability-definition boundary while keeping the application a modular monolith.  
S-level and route: S3; bounded implementation by Terra worker followed by independent read-only Luna review.  

## Acceptance

- `docs/INDEX.md` distinguishes current control documents, retained historical evidence, superseded material, and deletions; Task Packets, Gate Reports, production-deployment records, and Human visual conclusions remain retained evidence.
- A current capability-maturity matrix and Route B control document state the frozen order: Dashboard MVP, Word MVP, single-provider video Beta, single-model TTS narration Beta, platform production Gate, then real PPT prompt-quality evaluation. Playful Consumer is deferred pending real demand evidence.
- Public creation entry points retain only PPT, GPT Image 2 images, and web/app prototypes as formal capabilities; templates read “从模板创建” and keep snapshot reuse; “其它” is hidden; video is Beta and lists only a backend-integrated renderer; audio is AI narration Beta and lists only a real TTS renderer.
- A thin registry/definition owns capability id, entry, project intent/type, execution carrier, artifact type, state, public/Beta status. It does not execute business logic. Future document/dashboard/video/audio entries are disabled/hidden unless the limited verified Beta entry applies; no fake routes or success responses are introduced.
- Existing PPT and image paths retain compatible behavior. Tests cover registry filtering and public labels/hidden states. Documentation links resolve. The only deletion is the approved ignored `ProjectView.tsx.orig` copy unless the worker finds an explicitly documented, in-scope reason not to remove it.

## Non-goals

No Dashboard, Word, video, audio, Playful Consumer, provider, prompt/workflow, renderer, route, infrastructure, credential/permission, database, queue, microservice, deployment, production media run, migration, remote write, or Nginx-hotfix work.

## Compatibility

PPT, GPT Image 2 image, prototype, template snapshot reuse, existing daemon request formats, and existing project loading remain behavior-compatible. “Configured” never means “integrated/available”; model-directory membership never means public availability.

## Authorization boundary

Local source/document/test changes and a local commit only. No secrets or `.env` reads, credential output, paid provider call, production configuration/database/container change, deploy/restart, push, or other worktree modification.

## Assumptions

- Baseline branch `feature/ppt-clean-geometric`, HEAD `7ef1ffa8c5857cc079540be5992bd3cb7b29ef5b`.
- `git status --short --branch` was clean before this packet.
- Production image fact `vanjayak/taolong:m8-b5015b4` is historical context, not a production verification claim.

## Exact allowed reads/changes

- Read repository source, tests, docs, task/audit evidence, and package scripts, excluding secret-bearing files.
- Add/update `docs/INDEX.md`, current Route B/maturity documentation, this packet, and its Gate Report.
- Add a focused capability registry/definition and tests in the existing shared web/daemon/contracts layout only as needed for the public creation UI.
- Make the minimum related edits to `NewProjectPanel.tsx`, public-entry copy, media model filtering/labels, types/styles, and their existing focused tests.
- Delete only `apps/web/src/components/ProjectView.tsx.orig`.

## Forbidden actions

Everything outside the authorization boundary and all edits outside the target worktree; no deletion of tracked evidence, `evals/`, `audits/`, `tasks/`, user/project data, or production content.

## Native verification

Focused capability/UI tests, relevant daemon/contracts tests, web typecheck/build and daemon/contracts typechecks where scripts exist, existing PPT/image key regressions, `git diff --check`, allowed-file/status inspection, and local Markdown-link validation.

## Independent review requirement

Luna performs a read-only review after implementation and focused checks. Any in-scope finding is repaired by Terra and rechecked before final Gate Report.

## Stop conditions

Stop for a material contract/authority change; need for a new provider, paid call, production mutation, secret access, database/infrastructure work, unapproved deletion, or the same focused blocker after three repairs.

Gate Report path: `audits/PLATFORM-HISTORY-CLOSURE-MODULAR-MONOLITH-M9-gate-report.md`
