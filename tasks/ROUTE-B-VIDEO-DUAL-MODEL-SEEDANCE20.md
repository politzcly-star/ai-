# ROUTE-B-VIDEO-DUAL-MODEL-SEEDANCE20

Task ID: ROUTE-B-VIDEO-DUAL-MODEL-SEEDANCE20
Status: FROZEN - Human GO received 2026-08-03
Goal: Deliver a backward-compatible Route B video surface with selectable HappyHorse 1.1 and Seedance 2.0 models, model-specific pricing, a 15-second default, and the approved Chinese UI copy changes (`仪表盘` entry copy to `看板`, `Word 文档` entry copy to `Word`).
S-level and route: S4. Milestone 1 changes the Jinsha upstream contract, implemented by one Terra High `terra_worker` and independently reviewed by one Luna Medium `luna_verifier`. Milestone 2 applies the Taolong model-aware contract/UI migration using the same S3 loop. Root remains final acceptor.
Acceptance:
- Jinsha public `doubao-seedance-2.0` text-to-video contract accepts 15 seconds without weakening validation for unsupported inputs.
- Jinsha keeps authoritative usage-based Seedance billing aligned with the official no-video-input rate; reservations and final settlement/refund semantics remain intact.
- Taolong exposes exactly two public Route B video model choices: `happyhorse-1.1-t2v` and `doubao-seedance-2.0`.
- HappyHorse remains the default model and new video projects default to 15 seconds in every creation path.
- Model-specific duration, resolution, provider, estimated price/points, metadata validation, generation, and result rendering are consistent across web and daemon.
- Existing HappyHorse contract-version-2 projects remain readable and generatable.
- Requested creation UI copy renders as `看板` / `Word` without globally rewriting template content or user prompts.
- Focused tests, package tests, typechecks, guard, and builds matching the changed surfaces pass before any production action.
- Production acceptance, if separately authorized, creates one real 15-second HappyHorse artifact and one real 15-second Seedance artifact, verifies preview/download/non-empty MP4, and verifies charge plus failure/refund behavior without exposing credentials.
Non-goals:
- Adding Seedance fast or any third public video model.
- Image-to-video, audio generation, reference-video input, 1080P launch scope, database migration, or platform-wide renaming of the Chinese term `仪表盘`.
- Reworking unrelated Jinsha pricing, portal, auth, ranking, or marketplace changes already present in its dirty worktree.
Compatibility:
- Preserve existing Taolong HappyHorse project metadata and contract-version-2 behavior.
- Preserve Jinsha public model identifier `doubao-seedance-2.0` and its upstream mapping.
- Preserve SQLite, MySQL, and PostgreSQL compatibility; this task should require no schema mutation.
Authorization boundary:
- Human authorized source changes and local verification by freezing the reviewed route on 2026-08-03.
- No production deployment/restart, database mutation, paid generation, remote write, or credential read/output is authorized by this Packet. Those actions require separate explicit Human authorization after local gates pass.
Assumptions:
- HappyHorse remains the default public model.
- New projects default to 15 seconds.
- Seedance targets 15-second 720P first; a fallback to 480P is a contract change requiring root review before implementation.
- HappyHorse keeps deterministic per-second pricing; Seedance uses an estimate/reservation followed by authoritative token settlement.
Dirty baseline:
- Taolong worktree `D:\taolong-ai-worktrees\ppt-clean-geometric`, branch `feature/ppt-clean-geometric`, HEAD `0c9ad1a7435d14fda9bd4a804928b9edf2253479`, clean before this Packet.
- Jinsha worktree `D:\jinsha\jinshaxinxi`, branch `codex/JINSHAXINXI-UI-I18N-BILLS-20260615`, HEAD `922ab9b0003e5c751db1eab0cb8b9efa60fafb93`, has extensive inherited tracked and untracked Human changes. Target Seedance adapter/constants/tests and pricing files are already modified or untracked; implementation must preserve and distinguish that inherited baseline.
Exact allowed reads/changes:
- Jinsha: `relay/channel/task/doubao/{constants.go,adaptor.go,adaptor_test.go}` and only directly required focused billing/contract tests or task/audit evidence.
- Taolong: `apps/web/src/modules/{video,dashboard,word}/**`, `apps/web/src/components/{NewProjectPanel,EntryView,VideoGenerationPane,ProjectView}.tsx`, `apps/web/src/capabilities/registry.ts`, directly corresponding web tests; `apps/daemon/src/modules/video/**`, `apps/daemon/src/{media,server}.ts`, directly corresponding daemon tests; pure shared contracts only if required by the web/daemon API boundary.
- This Packet and its matching Gate Report.
Forbidden actions:
- Revert, delete, stage, commit, or reformat unrelated inherited changes.
- Read or output API keys, tokens, cookies, passwords, private keys, or environment secrets.
- Deploy, restart, mutate production/database state, invoke paid generation, or clean another worktree without separate explicit authorization.
Native verification:
- Jinsha focused Go tests for the Doubao task adapter and Seedance billing/settlement paths, followed by the narrowest relevant package tests.
- Taolong focused web/daemon tests, web and daemon typechecks/builds, `pnpm guard`, and `pnpm typecheck`.
- No browser or production verification until separately authorized.
Independent review requirement:
- One Luna Medium `luna_verifier` after each milestone, checking hidden acceptance, backward compatibility, billing correctness, security boundaries, and missing regression evidence.
Stop conditions:
- Upstream does not accept 15-second Seedance at the targeted resolution; authoritative billing cannot be preserved; a required change escapes the exact scope; the same concrete blocker remains after three focused repair attempts; or production/paid verification is reached without separate authorization.
Gate Report path: `audits/ROUTE-B-VIDEO-DUAL-MODEL-SEEDANCE20-gate-report.md`
