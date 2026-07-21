# Route B Video Beta 联合生产部署与验收 Task Packet

Task ID: `ROUTE-B-VIDEO-BETA-PRODUCTION-DEPLOYMENT`
Status: **FROZEN — Human production authorization received 2026-07-21**

## Goal and route

S4 production milestone: preflight → immutable candidate build → controlled `taolong`-only release → one authorized real 5-second video generation → production acceptance → rollback if a freeze condition is met → independent read-only Luna review → Gate Report.

Frozen source is `D:\taolong-ai-worktrees\ppt-clean-geometric`, branch `feature/ppt-clean-geometric`, clean HEAD `31e4b33919b9e72ffa81c550eb9895975d6d4f61`.  It includes video `585d98f` and short-entry labels `31e4b33`; no other source/configuration change is in scope.

## Acceptance

1. Release exactly the frozen source in an immutable tag containing `video-31e4b33` plus UTC timestamp, recording image ID/digest/size/source identity.
2. Only replace the production compose `taolong` image line and recreate only `taolong`; preserve the exact prior line in a timestamped `/tmp` backup.  No full-stack shutdown.
3. Post-release runtime is the candidate image, `running`/`healthy`, restart count `0`, health and logged-in projects are 200, unauthenticated projects API is 401, Nginx locations are unchanged, critical logs are empty, and served assets identify the candidate.
4. Desktop and 390×844 UI show, in order, 网页、PPT、从模板创建、图片、仪表盘 Beta、Word 文档、视频 Beta; old long public names and hidden audio/other entries do not appear; there is no horizontal overflow. 网页 remains prototype and 图片 remains `gpt-image-2`; no new project kinds are created.
5. Video UI exposes only xAI `grok-imagine-video`, text-to-video at 720p, 5/10/15 seconds, $0.35/$0.70/$1.05 provider estimates separate from points; it makes none of the excluded feature promises.
6. Exactly one real provider request is submitted: one permanently retained project named `[验收] Video Beta 5s <UTC>` with the authorized prompt. Evidence must show one project, one active task, one provider request ID, a recoverable queued→running→succeeded lifecycle, one charge, and a real nonzero `video/mp4` MP4 that previews and downloads in-product. Record safe metadata only (name, bytes, optional hash, duration/resolution, points before/after).
7. Existing web preview, PPTX, PNG MIME/nonzero, Dashboard preview/period, Word HTML/DOCX, projects/FileViewer/authenticated media retain their accepted behavior without additional paid projects.

## Authorization boundary

Authorized: candidate build; authenticated transfer/load using existing environment without extracting credentials; edit only the production compose `taolong` image line; recreate only `taolong`; one real 5-second provider call capped at $0.35; safe browser interaction using its existing signed-in state; documentation-only local commit.

Forbidden: access, print, copy, or commit secrets/.env/tokens/cookies/passwords/private keys; Nginx/database/schema/data/provider configuration/points-price changes; other containers; push/PR; deletion of any project/image/archive/worktree/data; second provider request or automatic paid retry; full-stack down.

## Compatibility and stop conditions

The existing internal prototype, `gpt-image-2`, project kinds, provider/model contracts, artifacts, and legacy project semantics remain intact. Any unhealthy service, nonzero persistent restart, failed primary route, wrong served bundle, public-entry/mapping/PWA regression, duplicate video project/task/charge, provider systematic failure/no valid playable-downloadable MP4/false success, legacy critical regression, or persistent critical logs freezes release. Rollback restores only the preserved prior `taolong` compose image line and recreates only `taolong`; it never deletes the real project or data.

## Required evidence

Preflight includes source identity/diff check, project-native tests/typechecks/production build, no migration/schema finding, baseline runtime/health/routes/logs/Nginx check, and candidate image identity. Registry authentication failure must fall back only to local image archive SHA-256, safe remote transfer, remote checksum, load and tag—not credential prompting.

Luna independently reviews production identity, tag, exact call/request/task counts, artifact/charge facts, legacy regression, runtime state, and rollback boundary. Gate Report: `audits/ROUTE-B-VIDEO-BETA-PRODUCTION-DEPLOYMENT-gate-report.md`.
