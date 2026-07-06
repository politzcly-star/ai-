# Points Currency Fix + Landing Entry — Delivery Manifest

**Date**: 2026-06-18
**Branch / tag**: not under git (workspace is not a git repo)
**Reviewer verdict**: APPROVED (with 3 critical bugs found and fixed)
**Compiler / test status**: not validated in production env (no `pnpm install` / `pnpm typecheck` / `pnpm test` run). MUST be validated on dev machine before deploy.

---

## Files changed (22)

### Backend — `apps/daemon/`

| File | Status | Lines (after marker strip) | Notes |
|---|---|---|---|
| `src/db.ts` | modified | 2593 | v8 schema migrations (3 tables: `point_packages`, `app_config`, `notification_queue`), 7 new exports, `createRechargeOrder` signature change, `markOrderAndCreditPoints` rewrite (atomic UPDATE-first), `getRechargeOrderById` SQL bugfix |
| `src/auth-routes.ts` | modified | 566 | new `GET /api/points/packages` (auth-gated), rewritten `POST /api/points/recharge/order` (takes `packageId`), updated notify handler (writes `alipay_trade_no`), `_req` → `req` bugfix on packages route |
| `src/payments.ts` | modified | 206 | deleted outdated "points (will be converted by Alipay if needed)" comment |
| `scripts/replay-recharge.ts` | **new** | 97 | CLI: `replay-recharge.ts --dry-run` to inspect, then run without flag to credit |
| `tests/db-migrations.test.ts` | **new** | 84 | tests for point_packages + app_config + recharge_orders v8 columns |
| `tests/points-packages.test.ts` | **new** | 148 | tests for `createRechargeOrder`, `markOrderAndCreditPoints`, notify handler, `getRechargeOrderById` new fields |
| `tests/points-packages-route.test.ts` | **new** | 77 | tests for `GET /api/points/packages` (auth required + 4 packages) |
| `tests/points-packages-order.test.ts` | **new** | 91 | tests for `POST /api/points/recharge/order` (400/401 paths) |
| `tests/replay-recharge.test.ts` | **new** | 102 | tests for `replayRecharge` (idempotent, dry-run, no-op) |

### Shared contracts — `packages/contracts/`

| File | Status | Lines | Notes |
|---|---|---|---|
| `src/api/points.ts` | **new** | 31 | `PointPackage`, `PointPackageListResponse`, `PaymentMethod`, `RechargeOrderRequest`, `RechargeOrderResponse` |
| `src/index.ts` | modified | 29 | added `export * from './api/points';` |

### Frontend — `apps/web/`

| File | Status | Lines | Notes |
|---|---|---|---|
| `src/api/auth.ts` | modified | 154 | `createRechargeOrder(packageId, method)` returning `RechargeOrderResult { orderId, points, bonusPoints, priceCny, qrCode, codeUrl, prepayId }` |
| `src/state/point-packages.tsx` | **new** | 71 | `usePointPackages()` hook with 5-min module cache + in-flight dedup |
| `src/components/PersonalCenter.tsx` | modified | 684 | removed hardcoded 6-amount grid + custom amount input; now uses `usePointPackages()` 4-档 |
| `src/components/RechargeDialog.tsx` | modified | 253 | removed `PRESET_PACKAGES`; now uses `usePointPackages()`; `handleRecharge` guards `selectedPackageId` |
| `src/components/EntryView.tsx` | modified | 768 | added `points-chip` button (💰 + balance) + `充值` button before avatar button, wired to `RechargeDialog` |
| `app/page.tsx` | modified | 127 | added `home-points-explainer` section, `points-faq` block, footer links (隐私/协议/客服), `useEffect` redirect logged-in → `/projects` |
| `tests/point-packages.test.tsx` | **new** | 52 | hook fetch + cache + refresh + error tests |
| `tests/personal-center-packages.test.tsx` | **new** | 36 | PC uses hook packages, not hardcoded |
| `tests/recharge-dialog-packages.test.tsx` | **new** | 28 | Dialog uses hook packages, not hardcoded |

---

## Critical bugs found and fixed during review

| # | Severity | File:line | Bug | Fix |
|---|---|---|---|---|
| 1 | **revenue-impacting** | `db.ts:2461` | `getRechargeOrderById` SQL omitted `points`, `bonus_points`, `alipay_trade_no` → `markOrderAndCreditPoints` always read `undefined` → user always got **0 points** on payment | Added 8 columns (`points, bonus_points, price_cny, exchange_rate, currency, alipay_trade_no, replayed_at, replay_notes`) to SELECT |
| 2 | **info leak** | `auth-routes.ts:331` | `GET /api/points/packages` had no auth → anonymous users could enumerate pricing | Added `getAuthContext` guard; returns 401 if no token |
| 3 | **defensive** | `db.ts:2543` | `markOrderAndCreditPoints` did SELECT-then-UPDATE; in HA/multi-process scenarios, two webhooks could both pass `status !== 'paid'` and double-credit | Swapped to atomic UPDATE-first with `WHERE id = ? AND status != 'paid'`; bail if `changes === 0` |

A new test in `points-packages.test.ts` validates the new columns are returned by `getRechargeOrderById`.

---

## Pre-deploy checklist (Day 5)

Run these on a dev machine, in order:

1. **Install + typecheck** (CATCHES type errors that production env couldn't):
   ```bash
   pnpm install
   pnpm typecheck
   pnpm --filter @taolong/daemon typecheck
   pnpm --filter @taolong/web typecheck
   ```
   If typecheck fails, FIX BEFORE PROCEEDING. Do not deploy type-broken code.

2. **Run daemon tests**:
   ```bash
   pnpm --filter @taolong/daemon test
   ```
   All 9 new tests (5 in points-packages.test.ts + 1 in route + 1 in order + 7 in replay-recharge) should pass.

3. **Run web tests**:
   ```bash
   pnpm --filter @taolong/web test
   ```
   All 3 new tests (point-packages + personal-center + recharge-dialog) should pass.

4. **Snapshot DB**:
   ```bash
   cp /www/wwwroot/ai.taolong.com/.od/app.sqlite /www/wwwroot/ai.taolong.com/.od/app.sqlite.pre-v8-billing
   ```

5. **Smoke test daemon locally**:
   ```bash
   pnpm tools-dev start web
   pnpm tools-dev inspect desktop status
   ```
   Confirm in startup log: `[config] points_per_cny=100 currency=CNY` and `[point-packages] 4 enabled`.

6. **Dry-run replay** (read-only):
   ```bash
   pnpm tsx apps/daemon/scripts/replay-recharge.ts --dry-run
   ```
   Show output to operations. Get sign-off.

7. **Run replay** (live write):
   ```bash
   pnpm tsx apps/daemon/scripts/replay-recharge.ts
   ```
   Verify in DB: `SELECT COUNT(*) FROM recharge_orders WHERE replayed_at IS NOT NULL` = total paid orders.

8. **End-to-end manual test**:
   - Visit `/` in a browser.
   - Confirm new "按次付费，简单透明" section is visible.
   - Log in.
   - Open Personal Center → Recharge tab.
   - Confirm 4 packages are listed (not 6 hardcoded).
   - Click a package → it shows points + bonus + price (e.g. 20,000 积分 (送 2,000) ¥200).
   - Click "立即支付 20,000 积分 ¥200" → expect 201 with `orderId`.
   - In DB: `SELECT * FROM recharge_orders WHERE orderId=?` → status=pending.
   - Trigger fake alipay webhook manually (or wait for real payment in test mode).
   - In DB: `SELECT points_balance FROM users WHERE id=?` → should equal 20,000 + 2,000 = **22,000** (not 0!).

9. **Monitor 1 hour**:
   - 5xx error rate < 5/min.
   - `recharge/order` 4xx/5xx < 5%.
   - No `throw 'order disappeared after update'` in logs.

---

## Rollback plan

If something goes wrong within 24h of deploy:

1. **Stop daemon**:
   ```bash
   pnpm tools-dev stop
   ```

2. **Restore DB**:
   ```bash
   cp /www/wwwroot/ai.taolong.com/.od/app.sqlite.pre-v8-billing /www/wwwroot/ai.taolong.com/.od/app.sqlite
   ```

3. **Revert code**:
   - If git is available, `git revert HEAD` (or use the patch below applied in reverse).
   - If not, the patch in section "Re-applying the patch" below can be applied with `patch -R`.

4. **Notify users**:
   - Anyone who recharged during the affected window needs their points manually re-credited.
   - The replay-recharge script will re-credit them on a future deploy.

5. **DO NOT** run `replay-recharge.ts` against the rolled-back DB unless the v8 migration is re-applied (it requires `points`/`bonus_points` columns).

---

## Re-applying the patch

The workspace is not a git repo, so there is no `git diff` output. To recreate the change set on a clean dev machine:

1. Copy the 13 **new** files (listed above) verbatim.
2. For the 9 **modified** files, do a 3-way manual merge:
   - Open each modified file at the dev machine.
   - Apply the corresponding changes from the spec + plan docs:
     - `docs/superpowers/specs/2026-06-18-points-currency-fix-and-landing-entry-design.md`
     - `docs/superpowers/plans/2026-06-18-points-currency-fix-and-landing-entry.md`
   - Each modified file has a header comment block (added by spec) describing what changed and why.

A future improvement: convert this manifest into a `git format-patch` once the workspace is moved into a git repo.

---

## Sign-off

- [ ] User reviewed code (this conversation: "通过")
- [ ] All marker comments removed (verified `grep -rE '// (TASK|BUGFIX)_DONE:' ...` returns 0)
- [ ] Dev-machine validation passed (`pnpm typecheck` + tests)
- [ ] Operations sign-off on dry-run replay output
- [ ] DB snapshot saved to `.od/app.sqlite.pre-v8-billing`
- [ ] Deployed to production
- [ ] 1-hour monitoring window passed
