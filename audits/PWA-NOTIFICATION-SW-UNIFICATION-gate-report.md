# Gate Report: PWA Notification Service Worker Unification

Task: `PWA-NOTIFICATION-SW-UNIFICATION`
Decision: **GO — local S3 evidence complete; production browser compatibility acceptance remains required before release**

## Baseline and scope

- Baseline was clean `feature/ppt-clean-geometric` at `7fef8f6`; inherited `c5d04ef` and `3503fd5` remain preserved.
- Changed only the frozen worker, notification helper, focused tests, Task Packet, and this Gate Report. No production, remote, deployment, database, Nginx, Docker, secret, or provider-registry action occurred.
- `apps/web/public/od-notifications-sw.js` remains in the public build as a deprecated compatibility worker for clients which have not loaded the new application bundle.

## Acceptance evidence

- App bootstrap and `showCompletionNotification` both register `/sw.js` at the default root scope with `updateViaCache: 'none'`. New source and output bundles have no `/od-notifications-sw.js` registration/reference.
- The primary worker retains the `taolong-v4` network-first cache behavior: `/api/` returns before cache handling; activation deletes only old `taolong-*` caches; cache writes are non-fatal.
- `sw.js` handles `push` (including absent/malformed data with title/body/data fallbacks) and `notificationclick`. Both primary and legacy worker navigation accept only same-origin targets, rejecting cross-origin and `javascript:` targets to the safe origin fallback.
- This migration has no `PushSubscription`, `pushManager.unsubscribe`, or subscription recreation code. Existing permission, local notification fallback, and application notification-toggle behavior are unchanged; no unavailable VAPID/backend subscription system was invented or modified.

## Checks

| Check | Result |
| --- | --- |
| `corepack pnpm --filter @taolong/web exec vitest run -c vitest.config.ts tests/utils/notifications.test.ts tests/runtime/pwa-cache-release.test.ts` | PASS — 2 files, 12 tests |
| `corepack pnpm --filter @taolong/web typecheck` | PASS |
| `$env:NEXT_DISABLE_TURBOPACK='1'; corepack pnpm --filter @taolong/web exec next build` | PASS in PowerShell; `out/sw.js` and `out/od-notifications-sw.js` both present |
| unified worker source/output SHA-256 | PASS — `19CE066494BF37A7625E25C53C4CE2A5D4CA1804BDF0159406D6B011E68D3E7A` |
| legacy worker source/output SHA-256 | PASS — `28C08CB44CDD11CDC9844FF3C3EB7751539107CEDCE71BB44BA12C8B9B5EC66E` |
| `rg -n "/od-notifications-sw\\.js" apps/web/src apps/web/out --glob '!od-notifications-sw.js'` | PASS — no new source/bundle legacy reference |
| `git diff --check 0050852..HEAD` and current `git diff --check` | PASS |
| requested registry + NewProjectPanel + mobile regression command | PARTIAL — NewProjectPanel/media/mobile: 38 PASS; registry: 5 known Node-environment failures because `localStorage` is absent. With `--environment jsdom`, 22 PASS and 2 unrelated existing exact-fetch-argument differences (`headers: {}`). No worker/PWA files participate in these failures. |
| package `build` script | SKIPPED as written: `NEXT_DISABLE_TURBOPACK=1 next build` is POSIX inline environment syntax and fails under PowerShell. The equivalent production build above passed. |

## Independent read-only review

- Luna reviewed the frozen packet, source diff, focused tests, build evidence, worker output hashes, and legacy-output retention.
- Result: no P0/P1 findings. The review required this Gate Report to preserve command, artifact, and compatibility evidence; that requirement is now satisfied.

## Residual risk and required production acceptance

Local tests cannot simulate a browser with an existing root registration whose active script is `/od-notifications-sw.js`, nor prove browser/platform `PushSubscription` continuity. Before the approved joint Word + Route B production release, verify:

1. A new browser without notifications enabled registers only `/sw.js`.
2. A browser with an old active `/od-notifications-sw.js` upgrades the same root registration to `/sw.js` after loading the release.
3. The existing push subscription remains present, a real push arrives, and click behavior reaches a safe same-origin target.
4. Old `taolong-v3` cache is retired and all six entry points load the new bundle.
5. An API cache-bypass control confirms `/api/` responses are never served from Service Worker cache.

No unresolved local P0/P1 remains; this task creates a local commit only and does not push, open a PR, or deploy.
