# ROUTE-B-VIDEO-DUAL-MODEL-SEEDANCE20 Gate Report

Date: 2026-08-03
Decision: **LOCAL GO / PRODUCTION PENDING SEPARATE AUTHORIZATION**
Packet: `tasks/ROUTE-B-VIDEO-DUAL-MODEL-SEEDANCE20.md`

## 1. Scope and route

- Classification: S4, delivered as two S3 milestones.
- Milestone 1: Jinsha public Seedance 2.0 contract, authoritative usage settlement, and safe public usage summary.
- Milestone 2: Taolong two-model Route B video UI/contract, 15-second default, model-aware billing and recovery, compatibility, copy changes, and pending-artifact isolation.
- Expected topology: root acceptor; one Terra High `terra_worker` writer per milestone; one Luna Medium `luna_verifier` read-only verifier after each milestone.
- Actual topology exposed by the platform: sequential `terra_worker` implementation and `luna_verifier` review; the named child identities matched their role contracts. Root model/effort identity was not exposed in this task context.
- No deployment, restart, remote write, database migration, credential read/output, or paid generation was performed.

## 2. Frozen product result

- Public video choices are exactly:
  - `happyhorse-1.1-t2v` (default)
  - `doubao-seedance-2.0`
- New video projects default to 15 seconds.
- HappyHorse keeps its existing fixed-point schedule and legacy V2 execution compatibility.
- Seedance launch scope is text-to-video, 720P, 15 seconds, using public alias `doubao-seedance-2.0` and upstream model `doubao-seedance-2-0-260128`.
- Seedance pricing is frozen at CNY 0.046 per 1K authoritative output tokens, converted at 10 platform points per CNY. The platform reserves a conservative 1,000,000-token ceiling (460 points), then settles to actual reported usage.
- Requested public copy is changed narrowly: `仪表盘` creation entry/title/button/empty-state wording becomes `看板`; `Word 文档` entry becomes `Word`. User content and unrelated template copy are not globally rewritten.

## 3. Milestone 1 — Jinsha upstream

Worktree: `D:\jinsha\jinshaxinxi`
Branch/HEAD baseline: `codex/JINSHAXINXI-UI-I18N-BILLS-20260615` / `922ab9b0003e5c751db1eab0cb8b9efa60fafb93`
Dirty-tree note: the worktree contained extensive inherited Human changes. Only the listed target files were changed; nothing was reverted, staged, committed, or cleaned.

Changed files:

- `relay/channel/task/doubao/constants.go`
- `relay/channel/task/doubao/adaptor.go`
- `relay/channel/task/doubao/adaptor_test.go` (new/untracked in the inherited worktree)

Accepted behavior:

- Only the public alias is advertised; direct use of the raw upstream model id is rejected.
- Requests are strictly text-only, 720P, 15 seconds; image/reference inputs, extension fields, conflicting durations, and unsupported modes fail before upstream execution.
- Public requests are forced to the frozen upstream model/resolution/duration.
- A completed Seedance response must contain positive authoritative token usage; missing/zero/invalid usage fails closed.
- Final settlement uses authoritative usage exactly once. Missing usage cannot bypass billing.
- Successful public responses expose only the authenticated proxy content URL and a redacted `usage.total_tokens`; upstream signed URLs, raw provider payloads, channel/user/billing/private metadata are not exposed.
- Legacy non-Seedance task conversion and billing behavior remain unchanged.

Verification:

- `go test -count=1 ./relay/channel/task/doubao ./relay/common ./common ./setting/ratio_setting` — PASS.
- `go test -count=1 ./relay/channel/task/...` — PASS.
- `git diff --check -- relay/channel/task/doubao` — PASS.
- Independent verifier: GO, P0=0, P1=0.

## 4. Milestone 2 — Taolong application

Worktree: `D:\taolong-ai-worktrees\ppt-clean-geometric`
Branch/HEAD baseline: `feature/ppt-clean-geometric` / `0c9ad1a7435d14fda9bd4a804928b9edf2253479`

Changed areas:

- Contracts/model registry: `packages/contracts/src/**`, `apps/{web,daemon}/src/modules/video/**`, and synchronized media registries.
- Creation/result UI and copy: `NewProjectPanel`, `VideoGenerationPane`, `ProjectView`, `EntryView`, dashboard/Word definitions and panes.
- Provider execution: Jinsha media polling/content download and authenticated Seedance usage parsing.
- Billing/recovery: SQLite transaction helpers, durable settlement markers, recharge recovery, boot reconciliation, and project-summary self-healing.
- Isolation: normal file list/read/preview/download/ZIP/batch paths, Agent project-file context, and authorized Live Artifact `project_files.search/read_json` all hide or reject an unsettled Seedance artifact.
- Focused tests for every changed boundary.

Accepted behavior and safety invariants:

- A V3 project freezes model, resolution, aspect, duration, pricing kind, reservation, and a SHA-256 request fingerprint.
- Request parameters must match the frozen project model/settings; mismatches and extension fields fail before billing/provider work.
- Seedance ignores every provider-supplied content URL and downloads only the canonical authenticated `/videos/{taskId}/content` endpoint.
- Final points are derived from positive authoritative `usage.total_tokens`; same-amount settlement retries are idempotent and conflicting amounts fail closed.
- If actual usage is below/equal/above the reservation, refund/no-op/supplement behavior is recorded atomically with a durable settlement marker.
- If the user lacks supplement points, the task remains recoverable without exposing its file. After recharge, the exact same request can settle the existing validated MP4 without another provider call.
- Recovery validates project-relative safe filename, non-symlink regular non-empty file, and MP4 `ftyp` signature.
- If task persistence succeeds but project summary persistence fails, a retry with the same request id repairs only the project summary; it does not replay provider or ledger work.
- Server-derived withheld paths cannot be supplied by the client. Tool-token and local-daemon Live Artifact refresh paths require ownership evidence and fail closed otherwise.
- V2 HappyHorse remains executable/readable; V1 legacy video remains read-only.

Verification:

- Daemon video routes: 31/31 PASS.
- Jinsha media adapter: 15/15 PASS.
- Live Artifact store/routes: 62/62 PASS.
- Web suite invocation: PASS (exit 0); targeted changed tests, including model cards/defaults, creation, result pane, registry and copy, passed within the suite.
- `corepack pnpm --filter @taolong/web typecheck` — PASS.
- `corepack pnpm --filter @taolong/daemon typecheck` — PASS.
- `corepack pnpm typecheck` — PASS across the serial workspace typechecks.
- `corepack pnpm guard` — PASS.
- `node scripts/verify-media-models.mjs` — PASS.
- `git diff --check` — PASS.
- Independent verifier after all repairs: **LOCAL GO**, P0=0, P1=0, P2=0.

Test-note: the focused daemon route tests emit existing backup-scheduler cleanup warnings after test databases close, but exit successfully. A prior accidental full daemon-suite run encountered existing parallel/hook timeouts and is not counted as a pass or a regression signal; the changed surfaces were covered by deterministic focused suites and repository-level type checks.

## 5. Production gate

Production remains **PENDING**. Local GO does not authorize deployment or paid calls.

Separate Human authorization is required for:

1. building/transferring and deploying the Jinsha and Taolong candidates;
2. restarting only the required services with a recorded rollback target;
3. one paid 15-second HappyHorse generation and one paid 15-second Seedance generation;
4. checking real preview/download/non-empty MP4, authoritative token usage, points delta, refund/supplement semantics, old HappyHorse project compatibility, mobile/desktop UI copy and model selection;
5. recording the final production image ids, health/log evidence, and rollback result.

Until that authorization and evidence exist, this report must not be described as a production PASS.

## 6. Residual risk

- Real Jinsha/Volcengine Seedance request/response compatibility, queue latency, token-usage shape, and actual charge can only be proven by an authorized paid production or staging call.
- Production configuration may not yet advertise/route the new public model even though local source contracts pass.
- No browser visual/production check was run in this milestone; only deterministic UI/component tests and type checks were run.
- Source changes are unstaged and uncommitted in both worktrees; the Jinsha target files overlap an inherited dirty baseline and require deliberate review before any commit or release packaging.
