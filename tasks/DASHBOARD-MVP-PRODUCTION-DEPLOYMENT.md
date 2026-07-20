# Task Packet: Dashboard MVP Production Deployment

Task ID: DASHBOARD-MVP-PRODUCTION-DEPLOYMENT
Status: COMPLETE / PASS - delegated Human GO received 2026-07-17; amended Human GO received 2026-07-18 for the minimal production Nginx redirect-loop repair, validation, and the previously authorized release flow; final Human waiver/disposition received 2026-07-20.

Goal: Deploy only the Dashboard MVP cumulative source at `2f71fc3` (`0e17084` included) to the existing Taolong production application, verify it through the normal product surface, and roll back immediately if any stated production safety condition is met.

## S-level and route

S4 formal production release: frozen packet -> independent preflight evidence -> native verification and isolated image smoke -> immutable image publication -> reversible production switch -> production acceptance -> independent Luna read-only review -> Gate Report.

## Acceptance

- The exact source is branch `feature/ppt-clean-geometric`, with implementation HEAD `2f71fc315dc13fafd54ffdc087e1fe1d24132464` and no source delta; the existing Dashboard Gate is PASS with no P0/P1.
- A unique immutable `vanjayak/taolong` tag is built from that source, passes a local container smoke, is published without overwriting an existing tag, and its registry/runtime digest is recorded.
- Production switches only the existing Taolong application image, preserves data/volumes/proxy/website state and the established `/api/` and `/projects/` Nginx precedence hotfix, and proves the running container uses the new digest.
- A normal authenticated production UI session creates one clearly named `[验收] Dashboard MVP <time>` project. It persists and reloads a non-empty `dashboard.html`, visibly marks simulated data, has 3 KPI cards, two chart types, period interaction, refresh/re-entry, and HTML download; it exposes neither a public link nor data-source controls.
- Desktop and 390x844 mobile creation/preview acceptance pass without retained account-identifying captures. Existing PPT, image, webpage, FileViewer, `/api/`, `/projects/`, and a project PNG remain healthy.
- No P0/P1 remains and Luna independently returns GO.

## Non-goals

No Word, video, audio, real data connector, paid provider call, source feature change, Git push, database migration/write outside normal product UI persistence, Nginx/system configuration change, user/account creation, or cleanup/deletion of data/images/containers/volumes.

## Authorization boundary

Human authorizes only: a unique immutable registry image push; switching the Taolong application to it using the established production mechanism; restarting/recreating only necessary application containers; one normal-UI Dashboard acceptance project with an already-authorized test account/session; and the diagnosed minimal Nginx repair for the `/projects` ↔ `/projects/` redirect loop, including a recoverable backup of the exact target file, `nginx -t`, and a graceful reload. No credentials, `.env`, cookies, tokens, passwords, private keys, or secret values may be opened, copied, printed, or recorded.

## Assumptions and dirty baseline

- This worktree is `D:\taolong-ai-worktrees\ppt-clean-geometric`; its only preflight dirty paths are this authorized Packet and Gate Report, while the implementation source remains exactly at the target HEAD with no source delta.
- Historical production image `vanjayak/taolong:m8-b5015b4` is a lead only; the actual active tag/digest and rollback target must be read from the running service before any write.
- Existing formal production topology is the host `jinsha-prod`, `docker-compose` 2.27.1, and the `taolong` service; this must be reconfirmed without reading secret-bearing configuration.

## Exact allowed reads/changes

- Read repository source/tests/docs/deploy scripts excluding secret-bearing files; query registry, Docker and production runtime state without exposing secrets.
- Add this Packet, the matching Gate Report, and redacted evidence only.
- Build/push the immutable release image; change only the existing service image reference through the verified release path; recreate/restart only that service; use normal product UI/API for the one acceptance project.

## Forbidden actions

Direct production database/SQL/migration changes; any Nginx/host change other than the authorized minimal `/projects` redirect-loop repair; new account creation; Git push; deployment of another commit; `latest` or existing-tag overwrite; cleanup/deletion; secret-bearing file reads or secret output; paid-provider invocation; and attempts to patch a production failure in place.

## Native verification

Contracts/daemon/web typecheck and production builds; Dashboard tests/eval; mobile entry; focused PPT/image/web/FileViewer regressions; `git diff --check`; image secret-content inspection; isolated container health/home/auth smoke; production health/home/login/core API/project/PPT-image-web/FileViewer/API/PNG smoke; short redacted log observation.

## Independent review requirement

Luna performs a read-only review of source/digest identity, actual running image, retained Nginx hotfix, production smoke evidence, rollback readiness/outcome, and facts versus inference.

## Final Human waiver and disposition (2026-07-20)

Human directly accepted the authenticated browser evidence—successful PNG load/decode, `image/png`, and 3,407,785 bytes—together with the separately verified unauthenticated 401 boundary as sufficient equivalent media-availability/authentication evidence. Human explicitly waived the otherwise required captured numeric authenticated HTTP 200 status. No session/cookie/token access, permission expansion, or further network-observation attempt is authorized or required for this Packet.

Human also directed that both the desktop and 390x844 mobile Dashboard acceptance projects remain in production as acceptance evidence. They are not to be deleted. This disposition supersedes the earlier one-project wording only for these two named production-evidence projects.

## Stop and automatic rollback conditions

Before deployment stop for an unprovable exact release/rollback path, active image/digest, retained Nginx precedence hotfix, clean source identity, safe credential-free operation, or image safety. After switch immediately roll back to the preflight running image if new health/digest differs; login/project list/existing PPT-image-web/FileViewer has P0/P1; Dashboard persistence/preview/mobile fails; `/api/`, `/projects/`, or PNG handling regresses; sustained 5xx/data-config risk occurs; or running/rollback state cannot be proven. Re-verify old health and report NO-GO; do not modify Nginx/database to mask failure.

Gate Report path: `audits/DASHBOARD-MVP-PRODUCTION-DEPLOYMENT-gate-report.md`
