# Task Packet: PWA Notification Service Worker Unification

Task ID: `PWA-NOTIFICATION-SW-UNIFICATION`
Status: **GO — S3 controlled implementation and independent read-only review required**

## Frozen goal

Make `/sw.js` the sole root-scope Service Worker script registered by new web clients. It must retain the PWA cache/update behavior from `7fef8f6` and own push plus notification-click behavior previously associated with `/od-notifications-sw.js`.

## Authority, baseline, and scope

- Worktree: `D:\taolong-ai-worktrees\ppt-clean-geometric`; branch `feature/ppt-clean-geometric`; clean baseline `7fef8f6`.
- Preserve inherited `c5d04ef` (Route B) and `3503fd5` (Word readiness); do not reset, revert, or alter unrelated work.
- Allowed production files: `apps/web/public/sw.js`, `apps/web/public/od-notifications-sw.js`, `apps/web/src/App.tsx`, `apps/web/src/utils/notifications.ts`, and a small colocated registration helper only if needed.
- Allowed tests and documents: focused web notification/PWA tests, this packet, and `audits/PWA-NOTIFICATION-SW-UNIFICATION-gate-report.md`.
- No production/remote/deployment/database/Nginx/Docker change, secret access, capability registry change, or feature work outside this boundary.

## Acceptance

1. Both app bootstrap and notifications ensure the same `/sw.js` registration at root scope with `updateViaCache: 'none'`; new code neither registers nor references `/od-notifications-sw.js` as a registration target.
2. `sw.js` retains cache safety: `/api/` bypasses SW caching, pages/static assets are network-first, only `taolong-*` caches are removed, and cache write failures cannot return old bundles.
3. The primary worker handles `push` and `notificationclick`, safely handles absent/malformed payload fields, displays notifications, and permits only safe same-origin click navigation.
4. Existing permission, subscription, VAPID/public-key conversion, backend subscribe/unsubscribe, and notification-toggle semantics remain intact. No code actively unsubscribes or unconditionally recreates an existing subscription during the worker migration.
5. `od-notifications-sw.js` stays in public output as a legacy compatibility file, marked deprecated; new code does not register it. This supports clients that have not yet loaded the new bundle.
6. Build output contains the unified worker, source/artifact hashes match, and focused notification, PWA cache, requested regression, typecheck, PowerShell-compatible build, and diff checks have evidence.

## Compatibility and rollback

- A client with a root registration whose active script is `/od-notifications-sw.js` can update the same registration to `/sw.js` after loading the new app. Existing `PushSubscription` is not touched by migration code; browser-platform continuity requires production acceptance evidence.
- Rollback is a source-level release rollback to the prior `7fef8f6` artifact. Do not delete the legacy script in this release.

## Stop conditions

Stop for unknown dirty worktree changes, a material protocol/URL-contract expansion, unsafe navigation requirement, missing authority for external mutation, or the same concrete blocker after three focused repairs.
