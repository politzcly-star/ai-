# DESIGN-PRODUCTION-RELIABILITY-M8 Gate Report

Task: DESIGN-PRODUCTION-RELIABILITY-M8
Decision: PENDING

## Baseline and scope

- Frozen HEAD: `1e5d85c6fcdb57e3cd5992d7c6ec69d2868c9219`
- Frozen production image: `vanjayak/taolong:ppt-timeout-1e5d85c`
- Scope: admin control plane, explicit GPT Image 2 generation, PPT asynchronous run/live workspace, focused safety and production deployment.
- Historical Executive Editorial V4, Clean Geometric, M7 and website/Hover conclusions remain protected.

## Acceptance evidence

- M8-A committed as `5a4d541`: raw admin bearer validation, 401/403 authority boundaries, masked/preserve-or-explicit-clear provider configuration.
- M8-B local implementation complete pending milestone commit: explicit image-template CTA, image-owned project metadata/provenance, direct GPT Image 2 task workspace, configured size-aware pricing, durable billing metadata, idempotency, cancellation and restart refund reconciliation.
- A controlled provider seam proves a successful 2K result becomes a real project file and changes billing from `reserved` to `charged`; cancellation and daemon restart each restore the balance exactly once.
- Production image/PPT smoke and M8-C evidence remain pending; overall decision therefore remains `PENDING`.

## Checks run

- Daemon focused Vitest: 6 files / 35 tests passed (`admin-security-routes`, media config/persistence/recovery/billing/image route). A later image-route-only run passed 5/5 including the successful 2K artifact path.
- Web focused Vitest: 2 files / 20 tests passed (`api/media`, existing `EntryView`).
- `@taolong/daemon` TypeScript build passed.
- Next.js 15.5.20 production build passed with `NEXT_DISABLE_TURBOPACK=1` (Windows-compatible invocation).
- `git diff --check` passed.

## Checks skipped

- Real GPT Image 2 call is deferred to the single authorized production 1K smoke after Docker verification and pricing configuration.
- Docker, production black box, real PPT run and Luna review remain pending until M8-C is implemented.
- Existing `App.mediaProviders` test file was not used as M8-B evidence because its pre-existing harness imports `App` as an undefined named export and omits `AuthProvider`; focused config and API tests cover the changed contract.

## Focused repair loops

1. Added a second idempotency/active-task check after asynchronous price resolution to close the concurrent-click window.
2. Added a submitting lock and refresh-safe polling to the dedicated image workspace; backend-generated UUID filenames prevent regeneration overwrite.
3. Route tests exposed undefined render-notification helpers as an unhandled rejection. Implemented best-effort notification helpers so notification failure cannot turn a successful billed artifact into a refund/failure; rerun completed without unhandled errors.

## Independent read-only review

PENDING.

## Safety boundaries

- Secrets remain opaque and excluded from responses, logs, commits and evidence.
- Production writes require backups and an explicit rollback target.
- Paid verification is limited to one 1K image and one PPT acceptance run authorized by the frozen Packet.

## Unsupported claims avoided

- Configuration/model visibility is not treated as proof of real media generation.
- Automated checks are not treated as a substitute for Human visual acceptance.
- A longer timeout is not treated as a performance improvement.

## Known limits and residual risk

- Production pricing values are intentionally not compiled as defaults. Missing prices fail closed; the production 1K/2K values must be explicitly configured before the paid smoke.
- Billing metadata is stored in a backward-compatible envelope inside the existing media task `file_json`; this avoids a production migration but requires preserving the envelope compatibility tests.
- GPT Image 2 compatibility through the configured OpenAI-compatible upstream is not proven until the authorized real smoke.
- M8-C PPT async workspace, Docker evidence, Luna review and production rollback/deployment evidence remain pending.
