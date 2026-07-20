# Gate Report: PWA Cache Release Hardening

Task: `PWA-CACHE-RELEASE-HARDENING`
Decision: **GO — independent read-only review and root acceptance complete**

## Scope and baseline

- Baseline: clean `feature/ppt-clean-geometric` at `c5d04ef`; inherited `3503fd5` is not changed or reverted.
- No production, deployment, remote write, database mutation, secret access, or notification-contract change occurred.
- Frozen user objective item 9 authorizes the format-only trailing-whitespace correction in the two existing `WORD-MVP-B-QUALITY` Task/Gate Markdown files; it does not modify their content or decisions.
- `apps/web/public/sw.js` is the authoritative Next public-directory worker. The unreferenced root `sw.js` was inspected as a baseline duplicate and intentionally left unchanged; no build, copy, registration, or runtime reference to it was found.
- The earlier Word gate's `git diff --check` PASS covered its then-current diff, so it did not report already-committed trailing whitespace. The later cross-commit check from `0050852` exposed those historical changed lines; this task removes only those two whitespace suffixes and does not rewrite the earlier conclusion.

## Implemented evidence

- API requests return before `respondWith`, cache writes, or cache fallbacks.
- Activation removes only older cache names beginning `taolong-`; unrelated origin caches remain intact.
- Navigation and static assets use network-first caching, so a successful current JS/CSS response wins over any stale cached bundle.
- Cache storage is now a non-fatal background optimization: if `caches.open` or `cache.put` rejects after a successful network response, that fresh response is still returned and no stale fallback is selected.
- The primary registration supplies `{ updateViaCache: 'none' }`; no polling or reload loop was introduced.
- Completion notifications retain `/od-notifications-sw.js` and its existing focused test.

## Checks

| Check | Result |
| --- | --- |
| `corepack pnpm --filter @taolong/web exec vitest run -c vitest.config.ts tests/runtime/pwa-cache-release.test.ts tests/utils/notifications.test.ts` | PASS after the P1 repair, 2 files / 9 tests; includes rejected `caches.open` and `cache.put` regression cases |
| `corepack pnpm --filter @taolong/web typecheck` | PASS before the P1 JavaScript-only repair; not rerun per authorized narrow-fix scope |
| `$env:NEXT_DISABLE_TURBOPACK='1'; corepack pnpm exec next build` plus `out/sw.js` SHA-256/content assertion | PASS after the P1 repair; source and artifact both `4A9F2A49469417FAEEB029ADD7F73B1B3796C45F5473CC9D3F260340DB4F3438` |
| package `build` script | SKIPPED as written: its POSIX inline environment assignment is not executable by PowerShell; the equivalent command above completed successfully |
| `git diff --check` plus new-file trailing-whitespace scan | PASS |
| requested registry/NewProjectPanel/mobile suite | PARTIAL: capability registry + NewProjectPanel/media/mobile passed (41 tests); provider registry had 5 failures in the configured Node environment because `localStorage` is absent. A jsdom retry reduced those to 2 pre-existing exact-fetch-argument differences (`headers: {}`); neither failure touches the PWA files or is in scope. |

## Independent review

- The independent Luna read-only review found and required repair of one P1: a cache-write rejection could previously enter the stale-cache fallback despite a successful network response.
- The narrow repair and its `caches.open`/`cache.put` rejection regressions were independently re-reviewed. Final conclusion: **GO** with P0/P1 = 0.
- The shared root scope of `/sw.js` and `/od-notifications-sw.js` remains the documented P2 residual risk below; it is intentionally outside this task's notification-contract boundary.

## Residual risk

The primary PWA worker and completion-notification helper remain two registrations at the same root scope. Their registration order can affect worker ownership. The task explicitly preserves the notification registration path and does not merge workers, so this remains a documented risk for a separately authorized compatibility change.
