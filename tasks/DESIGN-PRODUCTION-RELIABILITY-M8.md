# DESIGN-PRODUCTION-RELIABILITY-M8

Task ID: DESIGN-PRODUCTION-RELIABILITY-M8
Status: FROZEN - Human GO received 2026-07-16
Goal: Deliver one production-safe release that fixes the admin control plane, gives image templates a deterministic GPT Image 2 generation path, and moves PPT generation onto recoverable asynchronous Design Runs with an honest live workspace.
S-level and route: S4; frozen Task Packet -> Terra milestone implementation -> native checks and focused repair -> Luna read-only review -> Gate Report -> reversible Docker production deployment.

## Acceptance

### M8-A Admin authentication and secret handling

- Admin login returns a raw bearer token that is hashed exactly once by session validation; authenticated `/api/admin/me` succeeds.
- Non-admin, missing, malformed, expired and logged-out sessions fail closed with 401/403 as appropriate.
- Admin AI-config GET never returns a complete API key; it returns only configured state and optional tail metadata.
- Omitting `apiKey` during update preserves the stored key. Clearing requires an explicit clear action.
- Global text and media provider writes require admin authority and never emit keys in responses, logs or audit metadata.
- Existing admin functions, normal user authentication and production configuration remain compatible.

### M8-B Explicit image generation

- Image-template preview keeps Copy Prompt and adds a primary `Use this template to generate an image` action.
- The action creates an image project with `kind=image`, allowlisted model (fallback `gpt-image-2`), aspect, editable prompt and template provenance.
- Image projects submit directly to the existing asynchronous media task contract; they do not route through the text agent.
- The composer exposes an explicit surface/mode choice so paid image generation is never inferred from ambiguous prose.
- UI shows queued/running/done/failed/refunded state, survives refresh, prevents duplicate submission and opens the real generated file on success.
- Media input is validated before consumption. Billing is model/size-aware, fail-closed without a configured price, charged once on success or pre-authorized and refunded exactly once on failure/cancel.
- One production 1K GPT Image 2 smoke returns a valid real image, persists it under the owned project and verifies actual points/quota behavior. No video model is added in M8.

### M8-C PPT asynchronous generation and live workspace

- Current pipeline boundary is frozen at a 600,000 ms planner-provider timeout and a 720,000 ms total task deadline. This applies to the current single-planner-call plus local-render pipeline; per-slide media generation is out of scope.
- ProjectView stops using the blocking legacy PPT create path and uses the existing Design Run create/status/events/cancel contract.
- Creation returns quickly with a durable run/ticket identity. Refresh or SSE reconnect resumes the same run without duplicate provider calls or billing.
- The right canvas changes within 500 ms to an honest PPT generation workspace with elapsed time, typical 3-8 minute guidance, real stage state, server liveness/heartbeat and slide skeletons without fabricated content or percentages.
- The left conversation uses real Design Run events, not timer-generated fake progress.
- Cancellation propagates to the provider request, stops persistence, and does not charge points.
- Completion opens the real preview and exposes PPTX; failure keeps a useful canvas state and sanitized code (`PROVIDER_TIMEOUT`, `PROVIDER_RATE_LIMITED`, `INVALID_MODEL_OUTPUT`, `RENDER_FAILED`, `CANCELLED`).
- Artifacts and points are committed once only after success. Timeout, invalid output, render failure, cancel, reconnect and duplicate-click paths fail closed.

## Non-goals

- No Playful Consumer implementation or new PPT visual system.
- No change to approved Executive Editorial V4 or Clean Geometric visual grammar except integration wiring needed to display existing output.
- No automatic per-slide GPT Image generation inside PPT in M8.
- No new video provider/model and no prompt classifier that silently chooses a paid surface.
- No deployment platform, database engine or service split/refactor.
- No redesign of the existing generic user-facing PPT failure copy beyond the new structured workspace states.

## Compatibility

- Preserve production website static content and Hover fixes, M7 content planner, two approved PPT systems, events normalization hotfix and current public routes.
- Preserve legacy `/ppt-agent` for compatibility until the new UI path passes production; do not delete it in M8.
- Preserve existing projects, revisions, artifacts, user sessions, points ledger and media files.
- Existing text/video/audio project behavior must not route to GPT Image 2.

## Authorization boundary

- Human authorized implementation, focused tests, Docker Desktop build, reversible production deployment/restart, required production configuration backup and one low-cost real 1K image plus one real PPT acceptance run.
- Do not expose or persist plaintext credentials outside existing protected production stores. Do not print keys, cookies, session tokens or database secret fields.
- No migration or destructive cleanup without a separately reviewed, reversible migration step. Prefer additive schema or no schema change.
- No push, PR, GitHub CLI, paid video call, unrelated remote mutation or changes outside the named worktree and production application.

## Assumptions

- Current GPT-5.6 planner is one non-streaming OpenAI-compatible Chat Completions request with up to 7000 output tokens, followed by local rendering; 10 minutes is sufficient for that provider boundary and 12 minutes for the whole task.
- Nginx's existing long proxy timeout remains above the task limit.
- GPT Image 2 remains available through the configured Jinsha OpenAI-compatible media token; runtime availability and upstream pricing remain external risks.
- Current production snapshot before M8 is image `vanjayak/taolong:ppt-timeout-1e5d85c` with healthy status and zero restarts.

## Dirty baseline

- Worktree: `D:\taolong-ai-worktrees\ppt-clean-geometric`
- Branch: `feature/ppt-clean-geometric`
- HEAD at freeze: `1e5d85c6fcdb57e3cd5992d7c6ec69d2868c9219`
- `git status --short`: clean before this Packet and Gate Report are added.

## Exact allowed reads/changes

- `tasks/DESIGN-PRODUCTION-RELIABILITY-M8.md`
- `audits/DESIGN-PRODUCTION-RELIABILITY-M8-gate-report.md`
- Admin auth/config routes, auth helpers and focused tests under `apps/daemon` and `apps/web`.
- Existing media config, media task/generation routes, prompt-template UI, project creation metadata, ProjectView media submission, contracts and focused tests.
- Existing PPT Design Run service/routes/store/contracts, text-provider abort/deadline support, ProjectView/PPT API client/workspace UI/styles/i18n and focused tests.
- Minimal additive configuration/schema only when required for safe media price or durable run state, with explicit rollback evidence.
- Docker/deploy files only if the existing production image cannot carry the verified code without a scoped change.

## Forbidden actions

- Do not modify historical V4/M5/M7 acceptance conclusions.
- Do not delete or rewrite production projects, artifacts, users, points history or unrelated provider configuration.
- Do not read or disclose secrets; treat existing secret values as opaque during preserve/backup/restore.
- Do not change production website static/Hover behavior, deploy unrelated work, push remote Git state, run paid video generation or enable unimplemented models.

## Native verification

- Focused Vitest for admin auth/config, media route/billing/template/project flow, Design Run service/routes/store/client/workspace.
- Daemon TypeScript build, Web production build, repository-native model/contract checks, `git diff --check`.
- Docker Desktop production image build and isolated health/home/auth/media/PPT route smoke.
- Office evidence is required only if PPT renderer/spec changes; integration-only M8 reuses the already approved renderer and instead requires real preview/PPTX generation plus file validation.
- Production black box: admin login/config preservation; one 1K real GPT Image 2; one real six-page PPT run with live workspace/reconnect; public health/home/project routes; container health/restarts; points and artifact exactly-once checks.

## Independent review requirement

- Luna read-only review after all local and Docker checks, covering auth/session secrecy, billing/refund/idempotency, async recovery/deadline/cancel, UI truthfulness, regression boundaries and deployment rollback.

## Stop conditions

- Material change to 10/12 minute contract, pricing authority, project data model or production topology.
- Need to expose secrets, perform an unapproved destructive migration, call paid video, or alter protected website/PPT visual conclusions.
- Same concrete blocker after three focused repair attempts, unsafe production verification, or failed rollback rehearsal.

Gate Report path: `audits/DESIGN-PRODUCTION-RELIABILITY-M8-gate-report.md`

## Approved pricing addendum - 2026-07-17

- Human approved GPT Image 2 production prices: 1K = 15 points, 2K = 22 points, 4K = 40 points.
- Read-only upstream review confirmed the Jinsha OpenAI-compatible image gateway accepts and forwards `size` values for 1K, 2K and 4K and bills 4K as a distinct tier. This extends M8-B from the originally proven 1K/2K price shape to an explicit 1K/2K/4K user choice.
- 4K must be end-to-end and fail closed: shared types, admin price configuration, image workspace selection, request validation, durable billing metadata and provider request size must agree. 1K remains the default for projects without stored size metadata.
- The existing authorization still permits only one paid 1K production image smoke. 4K is verified through focused provider-seam tests and production configuration/UI black box; no paid 4K call is authorized or required for this Gate.
