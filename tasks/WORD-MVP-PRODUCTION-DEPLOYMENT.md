# Task Packet: Word MVP Production Deployment

Task ID: WORD-MVP-PRODUCTION-DEPLOYMENT
Status: FROZEN - delegated Human GO received 2026-07-20; repair/redeploy GO received 2026-07-20
Goal: Deploy only the cumulative Word MVP source at `2397f42` (functional commit `2ac1ea1`) to the existing Taolong production application and verify one normal-product Word project without provider or billing activity.

## S-level and route

S4 formal production release: frozen packet -> independent read-only preflight -> native verification and isolated image smoke -> immutable image transfer -> reversible service-only switch -> production acceptance -> independent Luna review -> Gate Report.

## Acceptance

- The exact `feature/ppt-clean-geometric` source `2397f42` is built as a new immutable image and the actual `taolong` runtime proves that identity, `running/healthy/0`.
- The existing Nginx `^~ /api/`, exact `/projects`, and `^~ /projects/` protections remain; health is 200, `/projects` has no redirect, and unauthenticated `/api/projects` is 401.
- Exactly one clearly named normal-UI Word project is created. It persists non-empty `document.html` and `document.docx`; HTML previews in FileViewer and DOCX downloads and opens read-only in Microsoft Word with title, summary, and two body sections.
- The same project supplies the 390x844 entry/detail evidence; read-only existing PPT, image, web, Dashboard, and PNG/media checks remain usable.

## Non-goals

No new source functionality, provider call, price/billing change, migration/SQL, Nginx or host configuration change, Git push/PR, account creation, deletion/cleanup, or a second Word acceptance project.

## Compatibility

Only the established `taolong` application service changes image. Production data, volumes, proxy, static site, and protected Nginx locations remain untouched. Word is deterministic local generation and costs zero; future pricing is a product configuration item outside this release.

## Authorization boundary

Human authorizes one unique image build, approved existing registry or credential-free offline transfer, only the necessary `taolong` service recreate, one normal authenticated UI Word acceptance project, Docker Desktop start/bounded wait if needed, and service-only rollback to the preflight image if a stated condition is met. No secret-bearing file or credential may be read, printed, copied, or recorded.

## Assumptions and dirty baseline

- Source worktree: `D:\taolong-ai-worktrees\ppt-clean-geometric`; branch `feature/ppt-clean-geometric`; required HEAD `2397f425072c4c375c4e25ea69733dde9f364b80`.
- Initial source baseline was clean before this Packet; the sole authorized local delta after freeze is this untracked Packet (and its eventual Gate Report). Target runtime/image and operational path must be re-established read-only before writes.
- Historical active image is a lead only: `vanjayak/taolong:dashboard-2f71fc3-20260717-090000` / `sha256:db5bdd...`; it is not trusted without recheck.

## Exact allowed reads/changes

- Read non-secret source, task/audit history, Docker/production runtime, public endpoints, existing logged-in browser state, and non-secret release tooling.
- Add this Packet and the Gate Report only; optional docs/evidence-only local commit, never amend/push.
- Build/tag/save/transfer/load the new image; service-only `taolong` switch or authorized service-only rollback; create the single stated Word project through UI.
- Correct the release build selection to the established SSR `deploy/Dockerfile` path, then rebuild/revalidate/redeploy under the same safety and acceptance gates. No Word or daemon business source change is required.

## Forbidden actions

Secrets or `.env` access/output; Git push/PR; Nginx/system/database/config/migration mutation; provider/billing calls; non-target source deployment; latest/old tag overwrite; deletion of any project/image/container/volume/archive; user creation; worktree cleanup; second Word acceptance submission.

## Native verification

Word daemon 5 tests, web/registry/new-project/mobile 19 tests, contracts/daemon/web typechecks, daemon/web builds, DOCX validator, diff check, focused PPT/image/web/Dashboard/FileViewer regressions, image-context inspection, isolated container smoke, production health/routing/log checks, authenticated desktop/Word/Office/mobile/legacy checks, and image/rollback identity evidence.

## Independent review requirement

Luna independently performs a read-only post-release review of source/runtime identities, protected routing, Word and legacy acceptance evidence, rollback readiness, and the final report. P0/P1 requires narrow authorized repair/retest or rollback.

## Stop conditions

Unprovable source/runtime/rollback identity; inability to use an existing non-secret path; forbidden scope change; P0/P1 release failure (roll back service only); or the same concrete blocker after three focused attempts.

Gate Report path: `audits/WORD-MVP-PRODUCTION-DEPLOYMENT-gate-report.md`
