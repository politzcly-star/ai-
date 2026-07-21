# Route B Video Beta 第三次生产部署与最终验收 Task Packet

Task ID: `ROUTE-B-VIDEO-BETA-PRODUCTION-FINAL`  
Status: **FROZEN — Human GO received 2026-07-21**  
Classification / route: **S4** — immutable candidate, controlled single-service release, zero-cost production gates, one capped paid call, independent Luna review.

## Frozen baseline and scope

- Sole source worktree: `D:\taolong-ai-worktrees\ppt-clean-geometric`.
- Required branch / feature HEAD: `feature/ppt-clean-geometric` at `5d6d5c98c5a7f65e294dc7a64f55bffa7aa5b277`; baseline status was clean before this Packet.
- Required ancestry includes Video MVP `585d98f`, short public entries `31e4b33`, refund-safety `fc6ccb8`, and the Video form-contract closure chain `93a70c2`, `e7df769`, `3f470a2`.
- Prior production image is revalidated read-only; its known identity is `vanjayak/taolong:word-route-b-4252d18-20260721T015710Z` / `sha256:f2309bfceeb866ac7650855d46287e92072e6c97b64c9e04556b9b927f5a34d2`.
- This Packet and final Gate Report are the only documentation changes permitted. They are not included in the candidate image and are not a source-feature change.

## Acceptance and authorization

1. Re-run frozen-source checks, read-only migration scan, production runtime baseline, and local production-bundle desktop/390x844 UI contract before build. Any Video forbidden control/field or mapping error is a pre-deploy NO-GO.
2. Build a candidate exclusively from the frozen feature HEAD, with a UTC tag containing `video-5d6d5c9`; record ID/digest/size/source identity. Transfer by normal non-secret auth or archive+SHA-256+SCP+remote `docker load` fallback only.
3. On production, preserve only the pre-release `taolong` compose `image:` line in a timestamped protected `/tmp` file; replace only that line and recreate only `taolong`. No stack-wide stop or other service action.
4. Before any paid call, production desktop/390x844 UI and HTTP gates must prove the seven short entries/order, Web→prototype and Image→`gpt-image-2`, the exact Video allowlist, no prohibited UI/bundle content, and rejection of malformed fields before provider/billing/task side effects.
5. At most one real xAI `grok-imagine-video` request: 720p, 5 seconds, 16:9 preferred, authorized prompt, capped at $0.35. Retain exactly one project named `[验收] Video Beta 5s <UTC>`; never retry if unknown or failed.
6. PASS requires exactly one project/task/provider request, recoverable queued→running→succeeded state, one charge/refund-safe ledger behavior, and a real nonzero downloadable/playable `video/mp4` MP4. Verify legacy Web/FileViewer, PPTX, PNG MIME/nonzero, Dashboard, Word HTML/DOCX, project/auth media without creating other paid work.

## Strict non-goals / safety boundaries

Never read, print, copy, commit, or expose secrets, `.env`, tokens, cookies, passwords, or private keys. Do not alter Nginx, database/schema/data, provider configuration, point pricing, other containers, source behavior, or remote configuration other than the anchored `taolong` image line. No push, PR, deletion, cleanup, additional provider request, or automatic paid retry.

## Rollback and stop conditions

Immediately restore the preserved image line and recreate **only** `taolong` if health/restarts/routes/bundle/PWA regress; entry order, mappings, or Video allowlist fail; malformed input can reach a side-effect boundary; duplicate project/task/request/charge/refund occurs; MP4 is absent/invalid/unplayable; systemic provider failure occurs; legacy critical regression or persistent serious logs appears. Preserve all acceptance/failed project data. Pre-deployment failures create no candidate release/paid project.

## Evidence and review

Record only safe metadata: commands/results, tags/IDs/checksums, route/status codes, visual observations, request/task/project counts, safe artifact metadata, points delta, and log keyword counts. Preserve the two prior production NO-GO results as history. A `terra_worker` executes the bounded rollout/acceptance evidence; an independent read-only `luna_verifier` reviews source identity, production identity, allowlist, paid-call/MP4/billing facts, legacy behavior, and rollback boundary. Final report: `audits/ROUTE-B-VIDEO-BETA-PRODUCTION-FINAL-gate-report.md`.
