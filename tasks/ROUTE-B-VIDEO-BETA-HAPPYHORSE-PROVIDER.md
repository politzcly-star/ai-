# Route B Video Beta HappyHorse provider Task Packet

Task ID: `ROUTE-B-VIDEO-BETA-HAPPYHORSE-PROVIDER`
Status: **FROZEN — Human GO received 2026-07-22**
Risk/route: **S4 milestone, Task Packet → terra implementation → checks → Luna review → Gate Report**

## Goal

Replace the incorrectly frozen xAI/Grok Video Beta execution path with the
Human-confirmed upstream gateway and model:

- create endpoint: `https://jinshaxinxi.cn/v1/videos`
- protocol: NewAPI/OpenAI-compatible asynchronous video jobs
- model: `happyhorse-1.1-t2v`
- public MVP: text-to-video, 720P, aspects `16:9`/`9:16`/`1:1`, durations
  `5`/`10`/`15` seconds

No supplied credential may be used. The credential pasted into conversation is
considered exposed and must be revoked; tests use fakes only.

## Frozen pricing and points

Use the official Alibaba Cloud international 720P list price, not its temporary
discount: `$0.14/second`. Accounting reference is `USD/CNY 7.20` and the
current product basis is `10 points/CNY`. Whole-request conversion rounds up:

| Duration | Provider estimate | Points |
|---:|---:|---:|
| 5s | $0.70 | 51 |
| 10s | $1.40 | 101 |
| 15s | $2.10 | 152 |

This schedule is the frozen product charge for this MVP. It must not reuse the
global AI `costPerCall`. Reserve exactly the duration-specific amount once;
success charges it, and every provider/task/persistence/cancel/invalid-artifact
failure refunds it idempotently using the existing referenced transaction.

## Provider contract and acceptance

- Add a distinct provider identity for the configured Jinsha/HappyHorse
  gateway; do not reuse `grok`, `OD_GROK_API_KEY`, or `XAI_API_KEY`.
- Use a provider-specific environment key such as `OD_JINSHA_API_KEY` plus the
  existing masked stored-media-config mechanism. The default non-secret base
  URL is `https://jinshaxinxi.cn/v1`.
- Submit `multipart/form-data` to `/videos` with `prompt`, model, `seconds`, and
  aspect-to-720P `size`. Poll `/videos/{id}` until success/failure/timeout.
  Retrieve a real non-empty MP4 from the returned URL or
  `/videos/{id}/content`; never persist a stub or HTML/JSON error body.
- Preserve upstream request/task id in non-secret task metadata/evidence.
  Do not log authorization headers or response bodies containing secrets.
- Public UI and metadata show HappyHorse/Jinsha, the correct model, official
  estimate, and exact points. Remove xAI-specific Video Beta wording/errors.
- Bump the Video Beta contract version. Existing v1 Grok projects and files
  remain readable/downloadable; they do not silently execute against the new
  paid provider. New projects use only the new contract.
- The general Grok image provider/legacy catalogue may remain for compatibility
  but must not be the public Video Beta route.
- Forged models, resolutions, durations, aspects, fields, and legacy-v1
  generation requests fail before provider invocation, task creation, or
  points mutation. Same `clientRequestId` remains idempotent.

## Allowed source scope

- `apps/daemon/src/modules/video/definition.ts`
- `apps/daemon/src/media.ts`
- `apps/daemon/src/media-models.ts`
- `apps/daemon/src/media-config.ts`
- `apps/daemon/src/server.ts`
- `apps/web/src/modules/video/definition.ts`
- `apps/web/src/api/media.ts`
- `apps/web/src/media/models.ts`
- `apps/web/src/capabilities/registry.ts`
- `apps/web/src/components/NewProjectPanel.tsx`
- `apps/web/src/components/VideoGenerationPane.tsx`
- `apps/web/src/components/ProjectView.tsx` only if required for v1 readability
- `apps/web/src/i18n/types.ts`
- `apps/web/src/i18n/locales/en.ts`
- `apps/web/src/i18n/locales/zh-CN.ts`
- `packages/contracts/src/api/projects.ts` only to widen the persisted Video
  Beta contract-version type for legacy v1 plus current v2
- `deploy/docker-compose.yml` only to add a blank environment pass-through;
  never put a credential value in it
- Focused tests under `apps/daemon/tests/` and `apps/web/tests/`
- This Packet and its Gate Report

Any other source file requires root approval before editing.

## Non-goals and authorization boundary

No use of the exposed key, authenticated upstream request, paid call,
production deployment/restart/configuration, database migration/write, Nginx,
registry, push/PR, secret file read, credential output, deletion, cleanup,
image-to-video, reference-to-video, 1080P, audio controls, dynamic FX feed,
temporary-discount pricing, or profit margin. Do not modify unrelated provider,
PPT, Word, Dashboard, image, authentication, or points-package behavior.

## Required evidence

- Provider unit tests cover exact multipart fields, create/poll/content flow,
  status mapping, timeout, upstream 4xx/5xx, malformed JSON, wrong MIME,
  zero/non-MP4 body, and abort without real network.
- Route/billing tests cover 51/101/152 reservation, success, all failure and
  cancellation refunds, idempotent client request, insufficient balance,
  missing provider preflight, forged input pre-mutation rejection, and legacy
  v1 no-provider-call behavior.
- Web tests cover public model routing, new project metadata, provider/cost/
  points display, zh-CN labels/errors, and legacy read-only behavior.
- Daemon/Web typecheck and tests, media-registry drift check, production builds,
  and `git diff --check` pass.
- Independent Luna review must return P0=0 and P1=0 for GO.

## Baseline and stop conditions

- Worktree: `D:\taolong-ai-worktrees\ppt-clean-geometric`
- Branch: `feature/ppt-clean-geometric`
- Baseline HEAD: `a55924f`
- Baseline status: clean

Stop for a real upstream call, secret access, production mutation, a required
database migration, contract ambiguity that changes public fields/pricing, or
the same blocker after three focused repairs.
