# Route B Video Beta UI contract closure Task Packet

Task ID: `ROUTE-B-VIDEO-BETA-UI-CONTRACT-CLOSURE`
Status: **FROZEN — Human GO received 2026-07-21**

## Goal and route

S3 hidden-acceptance and server-boundary repair: freeze one explicit Video
Beta allowlist, apply it to the browser form and daemon HTTP boundary, verify
the production bundle locally, and obtain an independent read-only Luna
review. This Packet is a source/test/local-build task only; it is not a
production release.

## Acceptance

- Video Beta accepts and displays only: a project name, text prompt, read-only
  xAI / `grok-imagine-video`, fixed `720p`, aspects `1:1`/`16:9`/`9:16`,
  durations `5`/`10`/`15`, and the separate provider estimates
  `$0.35`/`$0.70`/`$1.05`.
- The rendered desktop and 390x844 production bundle has no image-to-video,
  reference/upload/first-or-last-frame, audio/subtitle/voice control,
  `4:3`/`3:4`, extra model, edit/extend/template, or public-link promise.
- Create metadata and the HTTP request omit prohibited fields. Forged
  prohibited HTTP input returns a client error before provider invocation,
  billing/refund, task/request-id, artifact, or project-state mutation.
- Existing success/failure/recovery/idempotent-refund paths and the public
  Web/Image/PPT/Dashboard/Word entries remain compatible.

## Non-goals and compatibility

No provider/model/state-machine/pricing change, image-to-video or audio
implementation, migration, deployment, Dockerfile/configuration change,
production/database/remote mutation, secret access, paid call, push, PR, or
destructive operation. Existing stored video projects stay readable and
downloadable; old metadata cannot bypass a new generation allowlist. Public
entry labels and seven-entry order remain unchanged.

## Baseline and allowed scope

- Worktree: `D:\taolong-ai-worktrees\ppt-clean-geometric`
- Branch/clean baseline: `feature/ppt-clean-geometric` at
  `43ca021440948983038fef2d088f44cfc4c1f56f`.
- Allowed changes: Video module definition/allowlist; narrowly related web
  form/catalog/metadata handling; daemon validation; focused tests; this
  Packet, its Gate Report, Route B maturity, and the second production-retry
  Gate Report append-only follow-up link.
- Forbidden: overwrite/stash/reset/checkout/clean unknown changes; access or
  output `.env`, credentials, cookies, tokens, passwords, or private keys;
  invoke a real provider; deploy or alter production.

## Root-cause audit and source ownership

`apps/web/src/components/NewProjectPanel.tsx` maps general
`apps/web/src/media/models.ts` `MEDIA_ASPECTS`, which includes `4:3` and
`3:4`, and consumes the full Grok catalog hint that advertises image-to-video
and built-in audio. The matching daemon general media catalog and
`MEDIA_ASPECTS` are broader than the Beta contract. Those general sources may
remain for compatibility, but Video Beta must use its own module-owned
allowlist; the capability registry remains entry/public-label ownership only.
UI-only fields are form controls/hints. Metadata and API-bound fields include
model, resolution, aspect, length, prompt and any media/composition extension;
the latter must be omitted by the client and rejected by the daemon.

## Verification and stop conditions

Run focused DOM and HTTP-boundary tests (including fake generator/billing
spies), relevant web/daemon TypeScript and builds, `git diff --check`, and a
real local Web production build served/inspected at desktop and 390x844 with
screenshots. Docker build may be skipped only for external registry failure,
with the equivalent Next production build recorded. A forbidden final-bundle
control, a route bypass, broken state/billing regression, required migration,
or three failed repairs of the same blocker is NO-GO.

Independent review: a `luna_verifier` performs read-only review after
implementation; P0/P1 must be zero for GO.

Gate Report: `audits/ROUTE-B-VIDEO-BETA-UI-CONTRACT-CLOSURE-gate-report.md`.
