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
- M8-B committed as `c51f2b9`: explicit image-template CTA, image-owned project metadata/provenance, direct GPT Image 2 task workspace, configured size-aware pricing, durable billing metadata, idempotency, cancellation and restart refund reconciliation.
- M8-C committed as `679d516`: ProjectView now uses recoverable Design Runs, 600-second provider/720-second total deadlines, persisted ticket/run recovery, SSE heartbeat/replay, provider cancellation, structured failure codes and an honest right-canvas generation workspace. The legacy `/ppt-agent` server route remains compatible, while its browser call and timer-generated fake progress were removed from ProjectView.
- A controlled provider seam proves a successful 2K result becomes a real project file and changes billing from `reserved` to `charged`; cancellation and daemon restart each restore the balance exactly once.
- Local production-shaped image `taolong:m8-679d516` built successfully and ran as an isolated Docker container on `127.0.0.1:17456`; health, auth boundaries, idempotent Design Run creation, SSE heartbeat, restart recovery and image-price fail-closed behavior passed.
- In-app browser self-review against that container proved the real project flow renders `PPT 生成工作台`, truthful stage/duration/end state, `RENDER_FAILED` for the intentionally unconfigured local provider and an explicit no-charge message. No application console errors were recorded.
- Production repair `a63d07c` closed the absolute-deadline, post-billing compensation and media explicit-clear P1 gates. Planner post-processing repair `ce1b86d` then added an explicit production-only recovery path: rejected model JSON/SlideSpec is discarded and the approved deterministic visual system is rendered; provider, cancellation and renderer failures are not hidden by that fallback.
- `vanjayak/taolong:m8-ce1b86d` was built from the scoped worktree, passed an isolated-container smoke, transferred with matching SHA-256, and deployed by changing only the `taolong` image tag. The protected rollback bundle is `/www/wwwroot/ai.taolong.com/backups/m8-20260717-001110`; prior images remain present.
- Post-deploy production state: container `running/healthy`, restart count `0`, public homepage `200` / `31941` bytes, unauthenticated admin route `401`. The website static tree remained exactly 99 files with the same pre/post hash `89f0e5ae8ce6bd1d49754285b2cf45ebfe8300e7dc4edbfbcb87ba797e20ca98`, preserving the separately deployed website/Hover work.
- Authorized real PPT run `dr_b9b094a64a6e4619a7ea` completed in production with 10 Clean Geometric slides. The upstream planner returned after `86256ms`, its output was safely rejected, and audit recorded `plannerOutcome=fallback` / `planner_output_rejected` rather than `provider_failed`. Artifact `ppt_cd2805e5ae0b4713` and revision `av_78f961ee-836` were persisted; PPTX is `250099` bytes (SHA-256 `9e535cbea1a1c4bc02d13be318f12aaf446583cffb67dca1c8536c65f66caf3d`) and preview is `40235` bytes (SHA-256 `1d5ce25c4db7c5cdb02faa16cff9697aed8c1f97ec7e6dc23a2311a30fcfe81e`). Exactly 1 configured PPT point was consumed.
- A preceding smoke harness failed to stop after its initial HTTP 400 and polled an empty run id; no Design Run, provider call or point charge was created by that attempt. The corrected harness used fail-fast HTTP handling.
- Real GPT Image 2 remains blocked by the deliberately absent production 1K/2K point prices. Overall decision remains `PENDING` until Human supplies pricing and the single authorized 1K smoke passes.
- Read-only pricing evidence on 2026-07-17 established the upstream `gpt-image-2` cost: 1K high is `87100` Jinsha quota / approximately `CNY 1.177592`; 2K high is `130650` quota / approximately `CNY 1.766388`. Taolong production reports `pointsPerCny=10`, so rounded break-even is approximately 12/18 points. The recommended 15/22 points yields roughly 21.5%/19.7% gross margin, but remains unconfigured pending Human pricing authority.

## Checks run

- Daemon focused Vitest: 6 files / 35 tests passed (`admin-security-routes`, media config/persistence/recovery/billing/image route). A later image-route-only run passed 5/5 including the successful 2K artifact path.
- Web focused Vitest: 2 files / 20 tests passed (`api/media`, existing `EntryView`).
- M8-C daemon regression set: 4 files / 45 tests passed, including both Design Run and legacy `/ppt-agent` behavior.
- M8-C web regression set: 4 files / 12 tests passed, including durable ticket/heartbeat parsing, truthful workspace state, pre-run PPT identity recovery and existing PptStudio behavior.
- `@taolong/daemon` TypeScript build passed.
- Next.js 15.5.20 production build passed with `NEXT_DISABLE_TURBOPACK=1` (Windows-compatible invocation).
- `git diff --check` passed.
- Docker production image build passed for `taolong:m8-679d516`; `/api/health` returned healthy after initial start and again after `docker restart`.
- Local Docker black box passed: public homepage 200, unauthenticated protected routes 401, normal-user admin/media configuration 403, Design Run ticket idempotency, immediate SSE heartbeat, terminal structured failure, restart recovery, and GPT Image pricing missing -> 503 without charge.
- Browser UI self-review passed for homepage, disposable local login, project navigation and a real PPT submission; the right-hand workspace exposed the actual terminal stage and failure code without invented progress.
- Post-Luna repair regression passed: daemon 7 files / 78 tests and the related Web suites, including absolute total-deadline checks after planner return, during persistence and across billing; media-key preserve/explicit-clear API behavior; Design Run routes; legacy PPT workflow; Settings payloads and the truthful PPT workspace. Root also reran a broader daemon 6 files / 60 tests and Web 3 files / 90 tests successfully.
- Planner recovery repair passed daemon 8 files / 65 tests, followed by a final focused 6 files / 63 tests after Luna findings; daemon `tsc --noEmit`, Next.js 18-page production build and `git diff --check` passed. The suite proves rejected output fallback, provider failures do not fallback, cancellation audit is `cancelled`, renderer failures are not guessed from message text, and `fallbackReason` is safe-code validated.
- Docker image `vanjayak/taolong:m8-ce1b86d` built successfully; isolated smoke passed health, homepage 200 and unauthenticated admin 401 before deployment.

## Checks skipped

- Real GPT Image 2 call is deferred to the single authorized production 1K smoke after Docker verification and pricing configuration.
- The production black box and authorized real PPT run are complete. The authorized 1K image run is deferred because Human has not yet supplied the production 1K/2K point prices; the backend correctly fails closed when pricing is absent.
- Existing `App.mediaProviders` test file was not used as M8-B evidence because its pre-existing harness imports `App` as an undefined named export and omits `AuthProvider`; focused config and API tests cover the changed contract.

## Focused repair loops

1. Added a second idempotency/active-task check after asynchronous price resolution to close the concurrent-click window.
2. Added a submitting lock and refresh-safe polling to the dedicated image workspace; backend-generated UUID filenames prevent regeneration overwrite.
3. Route tests exposed undefined render-notification helpers as an unhandled rejection. Implemented best-effort notification helpers so notification failure cannot turn a successful billed artifact into a refund/failure; rerun completed without unhandled errors.
4. Independent root review found that a refresh before the Design Run create response could leave the assistant message without a PPT marker, allowing generic chat reattach to claim it. The marker is now persisted before the run id exists and has a focused regression test.
5. Expanded legacy `/ppt-agent` regression tests found the new failure classifier had hidden historical `BAD_REQUEST` intent validation. Structured Design Run codes now retain the original safe cause for the compatibility route; all 45 daemon regressions pass with the new 600-second contract.
6. Initial Luna review found three P1 gates: the 720-second timer did not fail closed after the provider returned, media-provider writes depended on a client preserve flag instead of explicit clear, and two Web pricing-shape assertions were stale. Repair now passes an absolute `deadlineAt` through route/workflow/renderer and checks it before rendering, persistence, revision and billing boundaries; a billing call that crosses the deadline is refunded idempotently by consume transaction id before revision/file cleanup and returns `PROVIDER_TIMEOUT`. Media writes now preserve omitted/blank secrets, accept legacy `preserveApiKey`, and clear only through `clearApiKey`; the Web deletion intent and pricing assertions are covered by focused tests.
7. Production evidence proved both earlier PPT failures were upstream HTTP 200 responses (1571 input tokens; 6288 and 4108 output tokens), not timeout or quota failures. The Design Run now discards structurally unsafe planner output and completes with the approved deterministic deck. Luna's first review of this repair found cancellation audit and phase-classification ambiguity; the repair now records cancellation truthfully, removes message-regex guessing, validates fallback audit codes and synchronizes the public delivery types.

## Independent read-only review

- Initial Luna review: FAIL with no P0 and three P1 findings (total-deadline enforcement, media explicit-clear semantics, two red Web assertions). Two P2 residuals were also recorded: terminal media-task status is retained for ten minutes, and Design Run preflight failures currently collapse to the safe but generic `RENDER_FAILED` state.
- Second Luna read-only pass: PASS with no P0/P1. It independently reran 7 daemon files / 78 tests, daemon TypeScript and `git diff --check`, and confirmed all three original P1 findings plus the strict post-billing deadline edge are closed.
- Planner-recovery Luna pass initially found three P1 and two P2 issues in cancellation/phase audit semantics, compatibility wording, metadata validation, public type synchronization and missing tests. After repair, its second read-only pass returned `PASS` with no remaining finding.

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
- Real upstream PPT smoke and production deployment evidence are complete. Real image smoke alone remains pending on Human pricing authority.
- Terminal failed/refunded media-task rows are retained for ten minutes; project artifacts and billing records remain durable, but late UI status reconstruction is limited.
- Design Run preflight failures fail closed without charge but currently use the generic `RENDER_FAILED` workspace code.
- Deadline-triggered point compensation is idempotent by consume transaction id, but an unrecoverable database error during the refund has no automatic retry/outbox; the run still fails closed and removes artifacts.
- The current cleanup audit uses the generic `billing_not_consumed` wording even after a deadline refund; ledger behavior is correct, but this audit label is imprecise.
- A stale pre-M8 browser page that expresses key deletion as a blank value will now preserve the key; refreshing loads the explicit-clear protocol.
