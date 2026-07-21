# Gate Report: Route B — 单 Provider 视频 Beta MVP

Task: `ROUTE-B-VIDEO-BETA-MVP`
Decision: **GO — source complete and locally verified; not deployed and not production-tested.**

## Baseline and scope

- Frozen Packet: [ROUTE-B-VIDEO-BETA-MVP.md](../tasks/ROUTE-B-VIDEO-BETA-MVP.md)
- Baseline: `feature/ppt-clean-geometric` at
  `e1b49d9423de395707b91442895c1b8826f6a338`, clean before the Packet.
- Scope: one xAI `grok` / `grok-imagine-video` text-to-video Beta in the
  existing modular monolith; video module definition, constrained existing
  media route/task integration, public-entry/UI changes, contracts, focused
  tests, and Route B control documentation.
- No Provider call, paid generation, deployment, production/database mutation,
  push, PR, secret access, or destructive cleanup occurred.

## Acceptance evidence

- The only public Video Beta model is xAI `grok-imagine-video`, 720p, with
  5/10/15-second and 16:9/9:16/1:1 inputs. The UI has no image/reference,
  first/last-frame, audio, edit, extend, template, or multi-model controls.
- The registry public sequence is prototype, PPT, template, GPT Image 2,
  Dashboard Beta, Word Beta, Video Beta; legacy audio/other items remain
  hidden.
- `POST /v1/videos/generations` returns a `request_id`; the existing real
  renderer polls `GET /v1/videos/{request_id}`, handles terminal outcomes,
  then promptly downloads the temporary provider URL. Video Beta rejects any
  stub, fallback, empty, or non-MP4 value before persistence; only a non-zero
  MP4 can become a succeeded artifact for preview/download.
- The server separates project creation from the long-running media task;
  exposes queued/running/succeeded/failed project/API state, uses a bounded
  eight-minute poll timeout, deduplicates a client request ID, allows one live
  task per project, reserves points once, charges on success, and refunds once
  on failure/restart. Legacy stored task state `done` is intentionally mapped
  to public `succeeded` for old SQLite/project compatibility.
- The video form dynamically displays xAI 720p estimates $0.35/$0.70/$1.05
  for 5/10/15 seconds and explicitly states that Taolong points are charged
  separately. No production point-price configuration was changed.

## Official model and price evidence

- [xAI Video Generation](https://docs.x.ai/developers/model-capabilities/video/generation): REST is a two-step asynchronous request-ID/poll flow; terminal states include pending, done, expired, and failed; generated URLs are temporary and should be persisted promptly; configurable duration is up to 15 seconds.
- [xAI grok-imagine-video model page](https://docs.x.ai/developers/models/grok-imagine-video): 720p output is $0.07 per second (hence $0.35/$0.70/$1.05 at the allowed durations).
- [xAI Videos REST API](https://docs.x.ai/developers/rest-api-reference/inference/videos): documents `POST /v1/videos/generations`, `request_id`, and `GET /v1/videos/{request_id}` result retrieval.

## Checks run

| Check | Exit/result |
| --- | --- |
| Daemon video route and persistence tests | 0 — 12 tests passed; covers single model, text-only input, queued/running/succeeded/failed snapshots, artifact safety, refund, restart recovery, and compatibility. |
| Daemon video plus image regression | 0 — 17 tests passed. |
| Daemon source and test TypeScript checks | 0. |
| Daemon build | 0. |
| Web registry/media/mobile focused suite | 0 — 8 tests passed; prior broader focused run: 22 tests passed. |
| Web typecheck | 0. |
| Windows-compatible `NEXT_DISABLE_TURBOPACK=1 next build` | 0. |
| `git diff --check` | 0. |
| Final 15-second cost assertion rerun | 0 — 1 file, 2 tests passed; $1.05 is explicitly asserted. |

## Visual and UI evidence

- The focused web suite asserts public registry ordering/hidden entries,
  constrained one-model media input, and the 390x844 creation drawer's page
  containment/no internal horizontal overflow. It also verifies 5/10/15-second
  $0.35/$0.70/$1.05 estimates. This is local jsdom/CSS assertion
  evidence, not a browser screenshot or production visual acceptance.

## Checks skipped and compensation

- No real xAI request, paid generation, credential access, deployment, or
  production validation: explicitly outside authorization. Official primary
  documentation and fake/provider-shaped fixtures cover the protocol contract;
  they are not presented as real-provider evidence.
- Full suite and browser screenshot acceptance were skipped to keep the S4
  module scope bounded. Focused regressions, typechecks, builds, and mobile
  layout assertions provide local compensation.
- The installed global pnpm is outside the repository engine range; successful
  checks used the worktree-local runners instead.

## Focused repair loops

1. Luna found no provider-cost disclosure in the form (P1). The narrow repair
   added the dynamic USD estimate and a clear separation from Taolong points,
   plus focused tests, typecheck, build, and diff-check reruns.
2. The third official REST documentation URL was added to the Packet, video
   definition, and maturity document.

## Independent read-only review

- Independent Luna review found no P0. It initially issued CONDITIONAL GO for
  the missing cost display; after the narrow repair it found P0/P1 = 0 and
  recommended **GO**. It separately verified the provider/model restriction,
  xAI request-ID polling, temporary URL persistence, real-artifact gate,
  billing/refund/restart handling, public `done` to `succeeded` mapping, and
  old-video compatibility.

## Known limits and residual risk

- Local fixtures prove only the application state machine; no real xAI
  response, real MP4, provider reachability, credentials, paid cost, video
  quality, or production deployment is claimed.
- HTTP-level tests do not independently mock the low-level xAI request/poll/
  download/MP4-signature sequence; route tests use provider-shaped fixtures.
- A daemon crash after a provider MP4 write but before task persistence can
  leave a real orphaned local MP4 while restart reconciliation marks the task
  failed and refunds once. UUID output names reduce overwrite risk. Likewise,
  a provider-side charge may already exist at restart even though the safe
  local points ledger refunds the interrupted reservation. These are explicit
  production-acceptance risks, not duplicate-charge behavior.
- The success database value remains legacy `done` because of the existing
  SQLite constraint; Video Beta API/project metadata maps it to `succeeded`.
  This preserves old projects but should be reconsidered only in a separately
  authorized schema migration.

## Safety boundaries

- No secret, credential, `.env`, token, cookie, private key, or Provider
  response was read or recorded.
- No production mutation, database migration, deployment, restart, remote
  write, push, or paid call was performed.

## Static public-entry naming increment (2026-07-21)

After this Gate, an authorized S1 local-only follow-up shortens the ordinary
creation labels to 网页/图片 (Web/Image) and matching form titles. It preserves
the prototype and `gpt-image-2` execution mappings, all Video Beta code, and
the previous no-deployment/no-real-provider boundary. Its focused checks and
independent local commit are recorded with that follow-up.
