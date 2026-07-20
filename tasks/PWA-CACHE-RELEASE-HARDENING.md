# Task Packet: PWA Cache Release Hardening

Task ID: `PWA-CACHE-RELEASE-HARDENING`
Status: **GO — independent read-only review and root acceptance complete**

## Goal

Prevent stale PWA releases from serving prior app bundles or retaining authenticated API responses, while preserving the existing completion-notification worker path.

## Scope and authority

- S3 controlled implementation in `D:\taolong-ai-worktrees\ppt-clean-geometric` from clean `c5d04ef`; inherited `3503fd5` is preserved.
- Production scope: `apps/web/public/sw.js` and the PWA registration in `apps/web/src/App.tsx`.
- Test scope: `apps/web/tests/runtime/pwa-cache-release.test.ts` plus the existing notification test.
- Documentation scope: this packet and `audits/PWA-CACHE-RELEASE-HARDENING-gate-report.md`.
- Frozen user objective item 9 explicitly authorizes the format-only correction of the trailing whitespace in `tasks/WORD-MVP-B-QUALITY.md` and `audits/WORD-MVP-B-QUALITY-gate-report.md`; neither document’s content or decision changed.
- Existing root `sw.js` was inspected and is byte-identical to the public worker at baseline, but no build/copy/runtime reference was found. `apps/web/public/sw.js` is the Next.js public-directory source copied into build output. The root file is not modified or deleted without authority.

## Acceptance

1. `/api/` never reaches `cache.put` and never uses a `caches.match` fallback.
2. Activation deletes only prior `taolong-*` application caches, not unrelated origin caches.
3. App shell and static resources use network-first behavior; stale JS/CSS bundles are offline fallbacks only.
4. Primary registration uses `updateViaCache: 'none'`; there is no update polling or forced reload loop.
5. Completion notifications keep registering `/od-notifications-sw.js`.

## Non-goals and residual risk

No deployment, remote mutation, database action, notification-worker merge, or change to notification behavior is authorized. The primary worker and notification helper still register two same-origin root-scope workers; browser registration ownership can therefore depend on registration timing. This task does not alter that existing notification contract.
