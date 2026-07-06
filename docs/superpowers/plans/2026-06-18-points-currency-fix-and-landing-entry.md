# 积分计费货币化修复 + 配套首页/付费入口 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复 1 积分=1 元的计费 bug（统一为 1 元=100 积分），把"充值套餐"从前端硬编码改为后端可配置 + 配套最小化 HomePage 与 header 充值入口；老用户全量补发 99 倍积分。

**Architecture:**
- 数据层：在 `apps/daemon/src/db.ts` 新增 `point_packages` / `app_config` 表，给 `recharge_orders` 加 8 个换算列；订单写入时同步记录积分/元/汇率。
- API 层：`packages/contracts/src/points.ts` 提供纯 TS DTO；`apps/daemon/src/auth-routes.ts` 新增 `GET /api/points/packages` 与重写 `POST /api/points/recharge/order`，后端从 package 算出 `total_amount`。
- 前端：`apps/web/src/state/point-packages.tsx` 提供 `usePointPackages()` hook；改 `PersonalCenter.tsx`、`RechargeDialog.tsx`、`AvatarMenu.tsx`；新增 `apps/web/app/page.tsx` 与 `(protected)/[[...slug]]/page.tsx` route group；新增 `HomePage.tsx`。
- 迁移：`apps/daemon/scripts/replay-recharge.ts` 一次性 CLI，幂等地为 `status='paid' AND replayed_at IS NULL` 订单补发 `(rate-1)` 倍积分。
- 端到端：`e2e/ui/points-packages-flow.test.ts`（Playwright）跨 web+daemon+SQLite 验证完整流程。

**Tech Stack:** TypeScript / Node 24 / pnpm@10.33.2 / SQLite (better-sqlite3) / Express / React 18 / Next.js 16 / Vitest / Playwright / tsx (CLI 入口).

**Spec:** `docs/superpowers/specs/2026-06-18-points-currency-fix-and-landing-entry-design.md`

**Constraints:**
- 改动严格落位：`apps/daemon/src/`、`apps/web/src/`、`packages/contracts/src/`、`apps/<pkg>/tests/`、`e2e/ui/`、`apps/daemon/scripts/`。
- TS-first；无新 npm 依赖；无新 `.js/.mjs/.cjs` 文件。
- `apps/web/**` 不 import `apps/daemon/src/**`；跨进程走 HTTP + contracts。
- 测试在 `apps/<pkg>/tests/`，**不**进 `src/`。
- git commit 不含 `Co-authored-by`。

**关键签名（精确版，给实施者落地参考）**

`apps/daemon/src/db.ts` 改造后的导出：

```ts
export interface PointPackage {
  id: string;
  points: number;
  bonus_points: number;
  price_cny: number; // 单位：分
  enabled: number;
  sort_order: number;
  created_at: number;
}
export interface AppConfigRow {
  key: string;
  value: string;
  updated_at: number;
}
export function listEnabledPointPackages(db: SqliteDb): PointPackage[];
export function getPointPackage(db: SqliteDb, id: string): PointPackage | null;
export function getAppConfig(db: SqliteDb, key: string): string | null;
// createRechargeOrder 改签名（旧: amount / 新: packageId）
export function createRechargeOrder(
  db: SqliteDb,
  userId: string,
  packageId: string,
  paymentMethod: string,
): { orderId: string; points: number; bonusPoints: number; priceCny: number };
// markOrderAndCreditPoints 改签名（旧: userId+amount / 新: 只接 orderId，从订单读 points+bonus_points）
export function markOrderAndCreditPoints(
  db: SqliteDb,
  orderId: string,
  alipayTradeNo?: string,
): void;
```

---

## Day 1 — 数据层

### Task 1: 新增 `point_packages` / `app_config` 表 + 启动 seed + 启动日志

**Files:**
- Modify: `apps/daemon/src/db.ts`
- Test: `apps/daemon/tests/db-migrations.test.ts`（新建）

- [ ] **Step 1: 写失败测试 — schema 与 seed**

新建 `apps/daemon/tests/db-migrations.test.ts`：

```ts
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  closeDatabase,
  getAppConfig,
  getPointPackage,
  listEnabledPointPackages,
  openDatabase,
} from '../src/db.js';

describe('v8 schema + seed', () => {
  let dataDir: string;

  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-v8-'));
    openDatabase('/tmp/nonexistent-repo', { dataDir });
  });

  afterEach(() => {
    closeDatabase();
  });

  it('seeds 4 enabled packages', () => {
    const pkgs = listEnabledPointPackages(openDatabase('/tmp/x', { dataDir }));
    expect(pkgs.map((p) => p.id)).toEqual([
      'pkg_100yuan',
      'pkg_200yuan',
      'pkg_500yuan',
      'pkg_1000yuan',
    ]);
  });

  it('writes app_config points_per_cny=100', () => {
    expect(getAppConfig(openDatabase('/tmp/x', { dataDir }), 'points_per_cny')).toBe('100');
  });

  it('looks up a single package', () => {
    const p = getPointPackage(openDatabase('/tmp/x', { dataDir }), 'pkg_100yuan');
    expect(p?.points).toBe(10000);
    expect(p?.price_cny).toBe(10000);
    expect(p?.bonus_points).toBe(0);
  });
});
```

- [ ] **Step 2: 跑测试 — 期望失败（这些函数未导出）**

```bash
pnpm --filter @taolong/daemon test db-migrations.test.ts
```

期望：`Cannot find name 'listEnabledPointPackages'` 或类似编译错误。

- [ ] **Step 3: 实现 schema + seed + 3 个新导出函数**

在 `apps/daemon/src/db.ts` 的 `runMigrations()` 数组里追加：

```ts
runMigrations(db, [
  /* ... 既有迁移 ... */
  { id: 'v8_add_point_packages_and_app_config', run: addPointPackagesAndAppConfig },
]);
```

新增表结构与 seed 函数（追加到 `db.ts` 文件末）：

```ts
export interface PointPackage {
  id: string;
  points: number;
  bonus_points: number;
  price_cny: number;
  enabled: number;
  sort_order: number;
  created_at: number;
}

export interface AppConfigRow {
  key: string;
  value: string;
  updated_at: number;
}

function addPointPackagesAndAppConfig(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS point_packages (
      id            TEXT PRIMARY KEY,
      points        INTEGER NOT NULL,
      bonus_points  INTEGER NOT NULL DEFAULT 0,
      price_cny     INTEGER NOT NULL,
      enabled       INTEGER NOT NULL DEFAULT 1,
      sort_order    INTEGER NOT NULL DEFAULT 0,
      created_at    INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_config (
      key        TEXT PRIMARY KEY,
      value      TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);
  const now = Date.now();
  const seed: Array<[string, number, number, number, number]> = [
    ['pkg_100yuan',  10000,  0,    10000, 10],
    ['pkg_200yuan',  20000,  2000, 20000, 20],
    ['pkg_500yuan',  50000,  6000, 50000, 30],
    ['pkg_1000yuan', 100000, 15000,100000, 40],
  ];
  const insPkg = db.prepare(
    `INSERT OR IGNORE INTO point_packages(id, points, bonus_points, price_cny, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  for (const [id, points, bonus, price, sort] of seed) {
    insPkg.run(id, points, bonus, price, sort, now);
  }
  const insCfg = db.prepare(
    `INSERT OR REPLACE INTO app_config(key, value, updated_at) VALUES (?, ?, ?)`,
  );
  insCfg.run('points_per_cny', '100', now);
  insCfg.run('currency', 'CNY', now);
}

export function listEnabledPointPackages(db: SqliteDb): PointPackage[] {
  return db.prepare(
    `SELECT id, points, bonus_points, price_cny, enabled, sort_order, created_at
     FROM point_packages WHERE enabled = 1 ORDER BY sort_order ASC`,
  ).all() as PointPackage[];
}

export function getPointPackage(db: SqliteDb, id: string): PointPackage | null {
  return (db.prepare(
    `SELECT id, points, bonus_points, price_cny, enabled, sort_order, created_at
     FROM point_packages WHERE id = ?`,
  ).get(id) as PointPackage | undefined) ?? null;
}

export function getAppConfig(db: SqliteDb, key: string): string | null {
  const row = db.prepare(`SELECT value FROM app_config WHERE key = ?`).get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}
```

启动日志：在 `openDatabase()` 函数里、迁移跑完后追加：

```ts
const rate = getAppConfig(db, 'points_per_cny');
const currency = getAppConfig(db, 'currency');
console.log(`[config] points_per_cny=${rate} currency=${currency}`);
```

- [ ] **Step 4: 跑测试 — 期望 PASS**

```bash
pnpm --filter @taolong/daemon test db-migrations.test.ts
```

期望：`3 passed`。

- [ ] **Step 5: Commit**

```bash
git add apps/daemon/src/db.ts apps/daemon/tests/db-migrations.test.ts
git commit -m "feat(db): add point_packages and app_config with 4-tier seed"
```

---

### Task 2: 给 `recharge_orders` 加 8 列换算字段 + 默认值迁移

**Files:**
- Modify: `apps/daemon/src/db.ts`
- Modify: `apps/daemon/tests/db-migrations.test.ts`

- [ ] **Step 1: 写失败测试 — 老订单的新列默认填充**

追加到 `apps/daemon/tests/db-migrations.test.ts`：

```ts
import { getRechargeOrderById } from '../src/db.js';

// 在 describe 块顶部加 helper（紧接 beforeEach 后）：
function seedLegacyOrder(db: SqliteDb, orderId: string, userId: string, amount: number) {
  db.prepare(
    `INSERT INTO users (id, email, password_hash, points_balance, created_at, updated_at)
     VALUES (?, ?, ?, 0, ?, ?)`,
  ).run(userId, `${userId}@x.test`, 'h', Date.now(), Date.now());
  db.prepare(
    `INSERT INTO recharge_orders (id, user_id, amount, payment_method, status, created_at)
     VALUES (?, ?, ?, 'alipay', 'pending', ?)`,
  ).run(orderId, userId, amount, Date.now());
}

// 新 describe 块：
describe('v8 add recharge_orders columns', () => {
  let dataDir: string;
  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-v8-cols-'));
    openDatabase('/tmp/nonexistent-repo', { dataDir });
  });
  afterEach(() => { closeDatabase(); });

  it('legacy pending order has new columns defaulted', () => {
    const db = openDatabase('/tmp/x', { dataDir });
    seedLegacyOrder(db, 'order_legacy_1', 'user_legacy_1', 100);
    const row = getRechargeOrderById(db, 'order_legacy_1') as
      | { points: number; bonus_points: number; price_cny: number; exchange_rate: number; currency: string; alipay_trade_no: string | null; replayed_at: number | null; replay_notes: string | null }
      | undefined;
    expect(row?.points).toBe(0);
    expect(row?.bonus_points).toBe(0);
    expect(row?.price_cny).toBe(0);
    expect(row?.exchange_rate).toBe(100);
    expect(row?.currency).toBe('CNY');
    expect(row?.alipay_trade_no).toBeNull();
    expect(row?.replayed_at).toBeNull();
    expect(row?.replay_notes).toBeNull();
  });
});
```

- [ ] **Step 2: 跑测试 — 期望失败**

```bash
pnpm --filter @taolong/daemon test db-migrations.test.ts
```

期望：编译错误（`getRechargeOrderById` 返回类型不含新字段）或运行时返回 undefined。

- [ ] **Step 3: 实现 ALTER TABLE 迁移**

在 `apps/daemon/src/db.ts` 顶部追加新迁移函数：

```ts
function addRechargeOrderColumnsV8(db: SqliteDb): void {
  const addCol = (sql: string) => {
    try { db.exec(sql); } catch (e: unknown) {
      if (!(e instanceof Error) || !/duplicate column/i.test(e.message)) throw e;
    }
  };
  addCol(`ALTER TABLE recharge_orders ADD COLUMN points INTEGER NOT NULL DEFAULT 0`);
  addCol(`ALTER TABLE recharge_orders ADD COLUMN bonus_points INTEGER NOT NULL DEFAULT 0`);
  addCol(`ALTER TABLE recharge_orders ADD COLUMN price_cny INTEGER NOT NULL DEFAULT 0`);
  addCol(`ALTER TABLE recharge_orders ADD COLUMN exchange_rate INTEGER NOT NULL DEFAULT 100`);
  addCol(`ALTER TABLE recharge_orders ADD COLUMN currency TEXT NOT NULL DEFAULT 'CNY'`);
  addCol(`ALTER TABLE recharge_orders ADD COLUMN alipay_trade_no TEXT`);
  addCol(`ALTER TABLE recharge_orders ADD COLUMN replayed_at INTEGER`);
  addCol(`ALTER TABLE recharge_orders ADD COLUMN replay_notes TEXT`);
}
```

在 `runMigrations()` 数组里 `v8_add_point_packages_and_app_config` **之前**插入：

```ts
{ id: 'v8_add_recharge_order_columns', run: addRechargeOrderColumnsV8 },
```

调整 `addPointPackagesAndAppConfig` 让它内部 `CREATE TABLE` 用 `IF NOT EXISTS`（已经写了），不依赖列顺序。

- [ ] **Step 4: 跑测试 — 期望 PASS**

```bash
pnpm --filter @taolong/daemon test db-migrations.test.ts
```

期望：4 个 it 全过。

- [ ] **Step 5: Commit**

```bash
git add apps/daemon/src/db.ts apps/daemon/tests/db-migrations.test.ts
git commit -m "feat(db): add 8 conversion columns to recharge_orders"
```

---

### Task 3: 改 `createRechargeOrder` 签名（amount → packageId）

**Files:**
- Modify: `apps/daemon/src/db.ts`
- Modify: `apps/daemon/tests/points-packages.test.ts`（新建）

- [ ] **Step 1: 写失败测试 — 用 packageId 下单**

新建 `apps/daemon/tests/points-packages.test.ts`：

```ts
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  closeDatabase,
  createRechargeOrder,
  getRechargeOrderById,
  listEnabledPointPackages,
  openDatabase,
} from '../src/db.js';

describe('createRechargeOrder with packageId', () => {
  let dataDir: string;
  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-orderpkg-'));
    openDatabase('/tmp/nonexistent-repo', { dataDir });
  });
  afterEach(() => { closeDatabase(); });

  function seedUser(db: ReturnType<typeof openDatabase>, userId: string) {
    db.prepare(
      `INSERT INTO users (id, email, password_hash, points_balance, created_at, updated_at)
       VALUES (?, ?, ?, 0, ?, ?)`,
    ).run(userId, `${userId}@x.test`, 'h', Date.now(), Date.now());
  }

  it('records points/bonus/price/exchange_rate/currency on order', () => {
    const db = openDatabase('/tmp/x', { dataDir });
    seedUser(db, 'u1');
    const r = createRechargeOrder(db, 'u1', 'pkg_100yuan', 'alipay');
    expect(r.points).toBe(10000);
    expect(r.bonusPoints).toBe(0);
    expect(r.priceCny).toBe(10000);
    const order = getRechargeOrderById(db, r.orderId) as
      | { points: number; bonus_points: number; price_cny: number; exchange_rate: number; currency: string }
      | undefined;
    expect(order?.points).toBe(10000);
    expect(order?.bonus_points).toBe(0);
    expect(order?.price_cny).toBe(10000);
    expect(order?.exchange_rate).toBe(100);
    expect(order?.currency).toBe('CNY');
  });

  it('throws on unknown packageId', () => {
    const db = openDatabase('/tmp/x', { dataDir });
    seedUser(db, 'u2');
    expect(() => createRechargeOrder(db, 'u2', 'pkg_does_not_exist', 'alipay'))
      .toThrow(/package not found/i);
  });

  it('throws on disabled package', () => {
    const db = openDatabase('/tmp/x', { dataDir });
    seedUser(db, 'u3');
    db.prepare(`UPDATE point_packages SET enabled = 0 WHERE id = 'pkg_500yuan'`).run();
    expect(() => createRechargeOrder(db, 'u3', 'pkg_500yuan', 'alipay'))
      .toThrow(/package not found|disabled/i);
  });

  it('concurrent creates produce 4 distinct orders', async () => {
    const db = openDatabase('/tmp/x', { dataDir });
    seedUser(db, 'u4');
    const ids = await Promise.all(
      Array.from({ length: 4 }, () =>
        Promise.resolve(createRechargeOrder(db, 'u4', 'pkg_200yuan', 'alipay')),
      ),
    );
    expect(new Set(ids.map((i) => i.orderId)).size).toBe(4);
    expect(listEnabledPointPackages(db).length).toBeGreaterThanOrEqual(1);
  });
});
```

- [ ] **Step 2: 跑测试 — 期望失败**

```bash
pnpm --filter @taolong/daemon test points-packages.test.ts
```

期望：`createRechargeOrder` 签名不匹配（编译错）或 `r.points` undefined。

- [ ] **Step 3: 改签名**

替换 `apps/daemon/src/db.ts` 里的 `createRechargeOrder`（行 1709 起）：

```ts
export function createRechargeOrder(
  db: SqliteDb,
  userId: string,
  packageId: string,
  paymentMethod: string,
): { orderId: string; points: number; bonusPoints: number; priceCny: number } {
  const pkg = getPointPackage(db, packageId);
  if (!pkg || pkg.enabled !== 1) {
    throw new Error(`Point package not found or disabled: ${packageId}`);
  }
  const orderId = `order_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const now = Date.now();
  db.prepare(
    `INSERT INTO recharge_orders
       (id, user_id, amount, payment_method, status,
        points, bonus_points, price_cny, exchange_rate, currency,
        created_at)
     VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?)`,
  ).run(
    orderId, userId, pkg.price_cny / 100, paymentMethod,
    pkg.points, pkg.bonus_points, pkg.price_cny, 100, 'CNY',
    now,
  );
  return {
    orderId,
    points: pkg.points,
    bonusPoints: pkg.bonus_points,
    priceCny: pkg.price_cny,
  };
}
```

注意：`amount` 列保留为 `price_cny / 100`（人民币元）以兼容历史支付宝回调解析逻辑（auth-routes.ts:425 处会读 `order.amount`）。

- [ ] **Step 4: 跑测试 — 期望 PASS**

```bash
pnpm --filter @taolong/daemon test points-packages.test.ts
```

期望：`4 passed`。

- [ ] **Step 5: Commit**

```bash
git add apps/daemon/src/db.ts apps/daemon/tests/points-packages.test.ts
git commit -m "feat(db): rewrite createRechargeOrder to take packageId"
```

---

### Task 4: 改 `markOrderAndCreditPoints` 签名（读订单入账）

**Files:**
- Modify: `apps/daemon/src/db.ts`
- Modify: `apps/daemon/tests/points-packages.test.ts`

- [ ] **Step 1: 写失败测试 — 入账金额来自订单而非外部传入**

追加到 `apps/daemon/tests/points-packages.test.ts`：

```ts
import { addPoints, markOrderAndCreditPoints } from '../src/db.js';

// 新 describe 块：
describe('markOrderAndCreditPoints', () => {
  let dataDir: string;
  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-credit-'));
    openDatabase('/tmp/nonexistent-repo', { dataDir });
  });
  afterEach(() => { closeDatabase(); });

  function seed(db: ReturnType<typeof openDatabase>, userId: string) {
    db.prepare(
      `INSERT INTO users (id, email, password_hash, points_balance, created_at, updated_at)
       VALUES (?, ?, ?, 0, ?, ?)`,
    ).run(userId, `${userId}@x.test`, 'h', Date.now(), Date.now());
  }

  it('credits points+bonus from order, writes alipay_trade_no', () => {
    const db = openDatabase('/tmp/x', { dataDir });
    seed(db, 'u1');
    const { orderId } = createRechargeOrder(db, 'u1', 'pkg_200yuan', 'alipay');
    markOrderAndCreditPoints(db, orderId, 'alipay_trade_001');
    const u = db.prepare(`SELECT points_balance FROM users WHERE id='u1'`).get() as { points_balance: number };
    expect(u.points_balance).toBe(20000 + 2000); // points + bonus
    const o = db.prepare(`SELECT status, alipay_trade_no FROM recharge_orders WHERE id=?`).get(orderId) as { status: string; alipay_trade_no: string };
    expect(o.status).toBe('paid');
    expect(o.alipay_trade_no).toBe('alipay_trade_001');
  });

  it('idempotent on second call', () => {
    const db = openDatabase('/tmp/x', { dataDir });
    seed(db, 'u2');
    const { orderId } = createRechargeOrder(db, 'u2', 'pkg_100yuan', 'alipay');
    markOrderAndCreditPoints(db, orderId, 't1');
    markOrderAndCreditPoints(db, orderId, 't2');
    const u = db.prepare(`SELECT points_balance FROM users WHERE id='u2'`).get() as { points_balance: number };
    expect(u.points_balance).toBe(10000);
  });

  it('also writes a point_transactions row with kind=recharge', () => {
    const db = openDatabase('/tmp/x', { dataDir });
    seed(db, 'u3');
    const { orderId } = createRechargeOrder(db, 'u3', 'pkg_500yuan', 'alipay');
    markOrderAndCreditPoints(db, orderId, 'tx1');
    const tx = db.prepare(
      `SELECT kind, amount, balance_after FROM point_transactions WHERE user_id='u3'`,
    ).get() as { kind: string; amount: number; balance_after: number };
    expect(tx.kind).toBe('recharge');
    expect(tx.amount).toBe(50000 + 6000);
    expect(tx.balance_after).toBe(50000 + 6000);
  });
});
```

- [ ] **Step 2: 跑测试 — 期望失败**

```bash
pnpm --filter @taolong/daemon test points-packages.test.ts
```

期望：`markOrderAndCreditPoints` 当前签名 `(db, orderId, userId, amount)` 与新调用不匹配。

- [ ] **Step 3: 改签名**

替换 `apps/daemon/src/db.ts` 行 2408 起的 `markOrderAndCreditPoints`：

```ts
export function markOrderAndCreditPoints(
  db: SqliteDb,
  orderId: string,
  alipayTradeNo?: string,
): void {
  const tx = db.transaction(() => {
    const order = getRechargeOrderById(db, orderId) as
      | { user_id: string; status: string; points: number; bonus_points: number }
      | undefined;
    if (!order) throw new Error(`order not found: ${orderId}`);
    if (order.status === 'paid') return;
    const total = (order.points ?? 0) + (order.bonus_points ?? 0);
    addRechargePoints(
      db,
      order.user_id,
      total,
      `Online recharge: ${orderId}`,
      { orderId, points: order.points, bonus_points: order.bonus_points, alipay_trade_no: alipayTradeNo },
    );
    db.prepare(
      `UPDATE recharge_orders
       SET status = 'paid',
           alipay_trade_no = COALESCE(?, alipay_trade_no),
           updated_at = ?
       WHERE id = ?`,
    ).run(alipayTradeNo ?? null, Date.now(), orderId);
  });
  tx();
}
```

- [ ] **Step 4: 跑测试 — 期望 PASS**

```bash
pnpm --filter @taolong/daemon test points-packages.test.ts
```

期望：`7 passed`（4 旧 + 3 新）。

- [ ] **Step 5: Commit**

```bash
git add apps/daemon/src/db.ts apps/daemon/tests/points-packages.test.ts
git commit -m "feat(db): rewrite markOrderAndCreditPoints to read points from order"
```

---

## Day 2 — API 层 + 前端 hook

### Task 5: 在 contracts 加 `points.ts` 纯 TS DTO

**Files:**
- Create: `packages/contracts/src/api/points.ts`
- Modify: `packages/contracts/src/index.ts`

- [ ] **Step 1: 写 DTO**

新建 `packages/contracts/src/api/points.ts`：

```ts
export interface PointPackage {
  id: string;
  points: number;
  bonusPoints: number;
  priceCny: number; // 单位：分
  enabled: boolean;
  sortOrder: number;
}

export interface PointPackageListResponse {
  packages: PointPackage[];
  currency: 'CNY';
  pointsPerCny: number;
}

export type PaymentMethod = 'alipay' | 'wechat';

export interface RechargeOrderRequest {
  packageId: string;
  paymentMethod: PaymentMethod;
}

export interface RechargeOrderResponse {
  orderId: string;
  points: number;
  bonusPoints: number;
  priceCny: number;
  qrCode?: string;
  codeUrl?: string;
  prepayId?: string;
}
```

- [ ] **Step 2: 在 index.ts 导出**

编辑 `packages/contracts/src/index.ts`，在 `'./api/orbit'` 那行附近插入：

```ts
export * from './api/points';
```

- [ ] **Step 3: 跑 typecheck**

```bash
pnpm typecheck
```

期望：`Type check passed`。

- [ ] **Step 4: Commit**

```bash
git add packages/contracts/src/api/points.ts packages/contracts/src/index.ts
git commit -m "feat(contracts): add points DTO for packages and recharge"
```

---

### Task 6: daemon 加 `GET /api/points/packages` 路由

**Files:**
- Modify: `apps/daemon/src/auth-routes.ts`

- [ ] **Step 1: 写失败测试 — 路由返回 4 档**

新建 `apps/daemon/tests/points-packages.test.ts`（如已存在则追加；用 `describe` 块隔离）：

```ts
import express from 'node:http';
import http from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildAuthRouter } from '../src/auth-routes.js';
import { closeDatabase, openDatabase, createUser, createSession } from '../src/db.js';

function startServer(db: ReturnType<typeof openDatabase>): Promise<{ url: string; close: () => Promise<void> }> {
  return new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    const router = buildAuthRouter(db);
    app.use(router);
    const server = http.createServer(app).listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise<void>((r) => server.close(() => r())),
      });
    });
  });
}

describe('GET /api/points/packages', () => {
  let dataDir: string;
  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-pkg-route-'));
    openDatabase('/tmp/nonexistent-repo', { dataDir });
  });
  afterEach(() => { closeDatabase(); });

  it('requires auth (401 without bearer)', async () => {
    const db = openDatabase('/tmp/x', { dataDir });
    const s = await startServer(db);
    const res = await fetch(`${s.url}/api/points/packages`);
    expect(res.status).toBe(401);
    await s.close();
  });

  it('returns 4 packages + currency + rate for an authenticated user', async () => {
    const db = openDatabase('/tmp/x', { dataDir });
    const u = createUser(db, { email: 'p1@x.test', passwordHash: 'h', displayName: 'P' });
    const sessId = `sess_${Math.random().toString(36).slice(2, 10)}`;
    const sessToken = `tok_${Math.random().toString(36).slice(2, 20)}`;
    const { hashToken } = await import('../src/auth.js');
    createSession(db, {
      id: sessId,
      userId: u.id,
      tokenHash: hashToken(sessToken),
      expiresAt: Date.now() + 3600_000,
    });
    const s = await startServer(db);
    const res = await fetch(`${s.url}/api/points/packages`, {
      headers: { Authorization: `Bearer ${sessToken}` },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      packages: Array<{ id: string; points: number; bonusPoints: number; priceCny: number }>;
      currency: string;
      pointsPerCny: number;
    };
    expect(body.currency).toBe('CNY');
    expect(body.pointsPerCny).toBe(100);
    expect(body.packages.map((p) => p.id)).toEqual([
      'pkg_100yuan', 'pkg_200yuan', 'pkg_500yuan', 'pkg_1000yuan',
    ]);
    expect(body.packages[1].bonusPoints).toBe(2000);
    await s.close();
  });
});
```

- [ ] **Step 2: 跑测试 — 期望失败（路由不存在）**

```bash
pnpm --filter @taolong/daemon test points-packages.test.ts
```

期望：`404`。

- [ ] **Step 3: 加路由**

在 `apps/daemon/src/auth-routes.ts` 的 `buildAuthRouter` 内部、`router.post('/api/points/recharge/order', ...)` **之前**插入：

```ts
router.get('/api/points/packages', requireAuth, (_req, res) => {
  const pkgs = listEnabledPointPackages(db).map((p) => ({
    id: p.id,
    points: p.points,
    bonusPoints: p.bonus_points,
    priceCny: p.price_cny,
    enabled: p.enabled === 1,
    sortOrder: p.sort_order,
  }));
  const rate = Number(getAppConfig(db, 'points_per_cny') ?? 100);
  res.json({ packages: pkgs, currency: 'CNY', pointsPerCny: rate });
});
```

在文件顶部 `import` 块添加：

```ts
import { listEnabledPointPackages, getAppConfig } from './db.js';
```

确保 `odDb` 注入 middleware 已设置（grep `odDb` 验证）；如果没有，把 `db` 注入到 `req` 上，参见现有路由模式。

- [ ] **Step 4: 跑测试 — 期望 PASS**

```bash
pnpm --filter @taolong/daemon test points-packages.test.ts
```

期望：`9 passed`（7 旧 + 2 新）。

- [ ] **Step 5: Commit**

```bash
git add apps/daemon/src/auth-routes.ts apps/daemon/tests/points-packages.test.ts
git commit -m "feat(api): add GET /api/points/packages"
```

---

### Task 7: 改 `POST /api/points/recharge/order` 收 packageId

**Files:**
- Modify: `apps/daemon/src/auth-routes.ts`

- [ ] **Step 1: 写失败测试 — 收 packageId，写订单带元/积分/汇率**

追加到 `apps/daemon/tests/points-packages.test.ts`：

```ts
describe('POST /api/points/recharge/order with packageId', () => {
  // ... 同样的 setup（dataDir/openDatabase/beforeEach/afterEach）
  it('writes order with packageId, not amount', async () => {
    const db = openDatabase('/tmp/x', { dataDir });
    const u = createUser(db, { email: 'o@x.test', passwordHash: 'h', displayName: 'O' });
    const tok = `tok_${Math.random().toString(36).slice(2, 20)}`;
    const { hashToken } = await import('../src/auth.js');
    createSession(db, {
      id: `sess_${Math.random().toString(36).slice(2, 10)}`,
      userId: u.id,
      tokenHash: hashToken(tok),
      expiresAt: Date.now() + 3600_000,
    });
    const s = await startServer(db);
    const res = await fetch(`${s.url}/api/points/recharge/order`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        Authorization: `Bearer ${tok}`,
      },
      body: JSON.stringify({ packageId: 'pkg_100yuan', paymentMethod: 'alipay' }),
    });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { orderId: string; points: number; bonusPoints: number; priceCny: number; qrCode?: string };
    expect(body.points).toBe(10000);
    expect(body.bonusPoints).toBe(0);
    expect(body.priceCny).toBe(10000);
    await s.close();
  });

  it('400 on unknown packageId', async () => {
    const db = openDatabase('/tmp/x', { dataDir });
    const u = createUser(db, { email: 'o2@x.test', passwordHash: 'h', displayName: 'O2' });
    const tok = `tok_${Math.random().toString(36).slice(2, 20)}`;
    const { hashToken } = await import('../src/auth.js');
    createSession(db, {
      id: `sess_${Math.random().toString(36).slice(2, 10)}`,
      userId: u.id,
      tokenHash: hashToken(tok),
      expiresAt: Date.now() + 3600_000,
    });
    const s = await startServer(db);
    const res = await fetch(`${s.url}/api/points/recharge/order`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${tok}` },
      body: JSON.stringify({ packageId: 'pkg_nope', paymentMethod: 'alipay' }),
    });
    expect(res.status).toBe(400);
    await s.close();
  });
});
```

- [ ] **Step 2: 跑测试 — 期望失败**

```bash
pnpm --filter @taolong/daemon test points-packages.test.ts
```

期望：`400` 或响应体不含 `points/bonusPoints/priceCny`。

- [ ] **Step 3: 改 handler**

定位 `apps/daemon/src/auth-routes.ts` 里 `POST /api/points/recharge/order`（约 320 行起），把：

```ts
const { amount, paymentMethod } = req.body as { amount?: number; paymentMethod?: string };
```

替换为：

```ts
const { packageId, paymentMethod } = req.body as { packageId?: string; paymentMethod?: 'alipay' | 'wechat' };
if (!packageId || !paymentMethod) {
  res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'packageId and paymentMethod required' } });
  return;
}
let orderResult: { orderId: string; points: number; bonusPoints: number; priceCny: number };
try {
  orderResult = createRechargeOrder(db, user.userId, packageId, paymentMethod);
} catch (e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  res.status(400).json({ error: { code: 'PACKAGE_NOT_FOUND', message: msg } });
  return;
}
const { orderId, points, bonusPoints, priceCny } = orderResult;
const totalAmountCny = priceCny / 100;
```

后续用 `orderId` / `totalAmountCny` 替换原来的 `order.orderId` / `amount`：

```ts
const cfg = getPaymentConfig(db);
const baseUrl = (req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http')
  + '://' + (req.headers['x-forwarded-host'] as string ?? req.headers.host ?? 'localhost');
const notifyUrl = `${baseUrl}/api/points/recharge/notify`;

let qrCode: string | undefined;
if (paymentMethod === 'alipay') {
  const alipay = await createAlipayTrade(
    orderId,
    totalAmountCny, // 元（数字）
    `积分充值-${points}积分`,
    cfg!,
    notifyUrl,
  );
  qrCode = alipay.qrCode;
} else {
  const wechat = await createWechatPayTrade(
    orderId,
    priceCny, // 分
    `积分充值-${points}积分`,
    cfg!,
    notifyUrl,
  );
  qrCode = wechat.codeUrl ?? wechat.qrCode;
}
res.status(201).json({ orderId, points, bonusPoints, priceCny, qrCode });
```

清理文件顶部 import —— `payments.ts` 的 `createAlipayTrade` 已有，签名见现有调用点。

- [ ] **Step 4: 跑测试 — 期望 PASS**

```bash
pnpm --filter @taolong/daemon test points-packages.test.ts
```

期望：所有用例 PASS。

- [ ] **Step 5: Commit**

```bash
git add apps/daemon/src/auth-routes.ts apps/daemon/tests/points-packages.test.ts
git commit -m "feat(api): POST /api/points/recharge/order takes packageId"
```

---

### Task 8: 改 `/api/points/recharge/notify` 与 `/api/points/recharge/qr` + 删除 payments 旧注释

**Files:**
- Modify: `apps/daemon/src/auth-routes.ts`
- Modify: `apps/daemon/src/payments.ts`

- [ ] **Step 1: 写失败测试 — notify 回调后写入 alipay_trade_no**

追加到 `apps/daemon/tests/points-packages.test.ts`：

```ts
describe('recharge notify handler', () => {
  // 同样的 setup
  it('calls markOrderAndCreditPoints(orderId, alipayTradeNo) and credits points', async () => {
    const db = openDatabase('/tmp/x', { dataDir });
    const u = createUser(db, { email: 'n@x.test', passwordHash: 'h', displayName: 'N' });
    const order = createRechargeOrder(db, u.id, 'pkg_200yuan', 'alipay');
    // 直接 POST notify（mock 验签在生产由 alipay SDK 验，这里跑单元测试绕过）
    const s = await startServer(db);
    const res = await fetch(`${s.url}/api/points/recharge/notify`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        out_trade_no: order.orderId,
        trade_no: 'alipay_9999',
        trade_status: 'TRADE_SUCCESS',
      }).toString(),
    });
    expect(res.status).toBe(200);
    const u2 = db.prepare(`SELECT points_balance FROM users WHERE id=?`).get(u.id) as { points_balance: number };
    expect(u2.points_balance).toBe(20000 + 2000);
    const o = db.prepare(`SELECT status, alipay_trade_no FROM recharge_orders WHERE id=?`).get(order.orderId) as { status: string; alipay_trade_no: string };
    expect(o.alipay_trade_no).toBe('alipay_9999');
    await s.close();
  });
});
```

- [ ] **Step 2: 跑测试 — 期望失败**

```bash
pnpm --filter @taemon test points-packages.test.ts
```

期望：`u2.points_balance` = 0（回调没入账）或 status ≠ 'paid'。

- [ ] **Step 3: 改 notify handler**

定位 `apps/daemon/src/auth-routes.ts` 行 423、438 处两个 `markOrderAndCreditPoints(db, outTradeNo, order.userId!, Number(order.amount))` 调用，替换为：

```ts
markOrderAndCreditPoints(db, outTradeNo, /* alipayTradeNo */ trade_no);
```

`trade_no` 已在 `outTradeNo` 附近解构出来；如果没有，参照现有解构代码补充。

同时把 `GET /api/points/recharge/qr` 响应里 `qrCodeUrl` 改名为 `qrCode`（如 spec）；若现状已是 qrCode 字段，跳过。

删除 `apps/daemon/src/payments.ts:113` 处的注释 `// points (will be converted by Alipay if needed)`：

```ts
// 旧：
// points (will be converted by Alipay if needed)
const result = alipay.tradePrecreate({...});

// 新：
const result = alipay.tradePrecreate({...});
```

- [ ] **Step 4: 跑测试 — 期望 PASS**

```bash
pnpm --filter @taolong/daemon test points-packages.test.ts
```

期望：全 PASS。

- [ ] **Step 5: Commit**

```bash
git add apps/daemon/src/auth-routes.ts apps/daemon/src/payments.ts apps/daemon/tests/points-packages.test.ts
git commit -m "feat(api): notify handler writes alipay_trade_no and credits from order"
```

---

### Task 9: 前端 hook `usePointPackages`

**Files:**
- Create: `apps/web/src/state/point-packages.tsx`
- Test: `apps/web/tests/point-packages.test.tsx`（新建）

- [ ] **Step 1: 写失败测试 — 缓存与 revalidate**

新建 `apps/web/tests/point-packages.test.tsx`：

```tsx
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { usePointPackages, __resetPointPackagesCache } from '../src/state/point-packages';

const mockFetch = vi.fn();
beforeEach(() => {
  mockFetch.mockReset();
  __resetPointPackagesCache();
  (globalThis as unknown as { fetch: typeof fetch }).fetch = mockFetch as unknown as typeof fetch;
});
afterEach(() => {
  vi.useRealTimers();
});

describe('usePointPackages', () => {
  it('fetches /api/points/packages once and caches for 5 minutes', async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({
        packages: [{ id: 'pkg_100yuan', points: 10000, bonusPoints: 0, priceCny: 10000, enabled: true, sortOrder: 10 }],
        currency: 'CNY', pointsPerCny: 100,
      }), { status: 200 }),
    );
    const { result, rerender } = renderHook(() => usePointPackages());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.packages).toHaveLength(1);
    expect(result.current.pointsPerCny).toBe(100);
    rerender();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('refresh() forces a refetch', async () => {
    mockFetch.mockResolvedValue(
      new Response(JSON.stringify({ packages: [], currency: 'CNY', pointsPerCny: 100 }), { status: 200 }),
    );
    const { result } = renderHook(() => usePointPackages());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await result.current.refresh();
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('returns error on 500', async () => {
    mockFetch.mockResolvedValueOnce(new Response('boom', { status: 500 }));
    const { result } = renderHook(() => usePointPackages());
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.packages).toEqual([]);
  });
});
```

- [ ] **Step 2: 跑测试 — 期望失败（模块未存在）**

```bash
pnpm --filter @taolong/web test point-packages.test.tsx
```

期望：模块解析失败。

- [ ] **Step 3: 实现 hook**

新建 `apps/web/src/state/point-packages.tsx`：

```tsx
import { useCallback, useEffect, useState } from 'react';

import type { PointPackage, PointPackageListResponse } from '@taolong/contracts';

const FIVE_MINUTES = 5 * 60 * 1000;

interface Cache {
  fetchedAt: number;
  data: PointPackageListResponse | null;
  inFlight: Promise<PointPackageListResponse> | null;
}

const cache: Cache = { fetchedAt: 0, data: null, inFlight: null };

export function __resetPointPackagesCache(): void {
  cache.fetchedAt = 0;
  cache.data = null;
  cache.inFlight = null;
}

export function usePointPackages(): {
  packages: PointPackage[];
  currency: PointPackageListResponse['currency'];
  pointsPerCny: number;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
} {
  const [data, setData] = useState<PointPackageListResponse | null>(cache.data);
  const [isLoading, setIsLoading] = useState<boolean>(cache.data === null);
  const [error, setError] = useState<string | null>(null);

  const fetchOnce = useCallback(async (force = false): Promise<void> => {
    const stale = Date.now() - cache.fetchedAt > FIVE_MINUTES;
    if (!force && cache.data && !stale) {
      setData(cache.data);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const promise = cache.inFlight ?? fetch('/api/points/packages', { credentials: 'include' })
        .then(async (r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return (await r.json()) as PointPackageListResponse;
        });
      cache.inFlight = promise;
      const fresh = await promise;
      cache.data = fresh;
      cache.fetchedAt = Date.now();
      setData(fresh);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      cache.inFlight = null;
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { void fetchOnce(false); }, [fetchOnce]);

  return {
    packages: data?.packages ?? [],
    currency: data?.currency ?? 'CNY',
    pointsPerCny: data?.pointsPerCny ?? 100,
    isLoading,
    error,
    refresh: () => fetchOnce(true),
  };
}
```

确认 `@taolong/contracts` 在 `apps/web/package.json` 已是 dependency：

```bash
rg -n '"@taolong/contracts"' apps/web/package.json
```

如未引用，加：

```json
"dependencies": {
  "@taolong/contracts": "workspace:*"
}
```

然后 `pnpm install`。

- [ ] **Step 4: 跑测试 — 期望 PASS**

```bash
pnpm --filter @taolong/web test point-packages.test.tsx
```

期望：`3 passed`。

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/state/point-packages.tsx apps/web/tests/point-packages.test.tsx apps/web/package.json pnpm-lock.yaml
git commit -m "feat(web): usePointPackages hook with 5-minute revalidate"
```

---

### Task 10: 改 `PersonalCenter.tsx:407` 删硬编码用 hook

**Files:**
- Modify: `apps/web/src/components/PersonalCenter.tsx`

- [ ] **Step 1: 写失败测试 — 渲染不依赖硬编码数组**

新建 `apps/web/tests/personal-center-packages.test.tsx`：

```tsx
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { __resetPointPackagesCache } from '../src/state/point-packages';

const mockFetch = vi.fn();
afterEach(() => { mockFetch.mockReset(); __resetPointPackagesCache(); });

vi.mock('../src/state/auth', () => ({ useAuth: () => ({ user: { id: 'u1', pointsBalance: 1000 } }) }));

// 引入组件
import { PersonalCenter } from '../src/components/PersonalCenter';

describe('PersonalCenter packages section', () => {
  it('renders 4 packages from API, not hardcoded [50,100,200,500,1000,2000]', async () => {
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({
      packages: [
        { id: 'pkg_100yuan', points: 10000, bonusPoints: 0, priceCny: 10000, enabled: true, sortOrder: 10 },
        { id: 'pkg_200yuan', points: 20000, bonusPoints: 2000, priceCny: 20000, enabled: true, sortOrder: 20 },
      ],
      currency: 'CNY', pointsPerCny: 100,
    }), { status: 200 }));
    (globalThis as unknown as { fetch: typeof fetch }).fetch = mockFetch as unknown as typeof fetch;
    render(<PersonalCenter />);
    await waitFor(() => screen.getByText(/pkg_100yuan|10000 积分|100 元/));
    // 硬编码数字 50/100/200/500/1000/2000 不应再作为"档位金额"出现（用户余额 1000 是允许的）
    // 用 grep 验证 src 文件已无硬编码：见 Step 5。
  });
});
```

- [ ] **Step 2: 跑测试 — 期望失败**

```bash
pnpm --filter @taolong/web test personal-center-packages.test.tsx
```

期望：组件仍渲染硬编码数字，或 fetch 未调用。

- [ ] **Step 3: 改 `PersonalCenter.tsx`**

读 `apps/web/src/components/PersonalCenter.tsx:407`（实际行号以 `rg -n '\[50, 100' apps/web/src/components/PersonalCenter.tsx` 为准）。删硬编码数组：

```tsx
// 旧：
const RECHARGE_AMOUNTS = [50, 100, 200, 500, 1000, 2000];

// 新：删除
```

把消费这个数组的 JSX 改为消费 `usePointPackages()`：

```tsx
import { usePointPackages } from '../state/point-packages';

// 组件内部：
const { packages, isLoading, error } = usePointPackages();

if (isLoading) return <Skeleton />;
if (error) return <Toast>积分套餐加载失败，请稍后重试</Toast>;

return (
  <div>
    {packages.map((p) => (
      <button key={p.id} onClick={() => onPick(p)}>
        {p.points.toLocaleString()} 积分{p.bonusPoints > 0 ? `（送 ${p.bonusPoints.toLocaleString()}）` : ''}
        <span>¥{(p.priceCny / 100).toFixed(0)}</span>
      </button>
    ))}
  </div>
);
```

如已有 `onPick(amount)` 回调，改成 `onPick(package: PointPackage)`，并把这个 `onPick` 透传给 `RechargeDialog`（见 Task 11）。

- [ ] **Step 4: 跑测试 — 期望 PASS**

```bash
pnpm --filter @taolong/web test personal-center-packages.test.tsx
```

期望：`1 passed`。

- [ ] **Step 5: grep 验证硬编码已删**

```bash
rg -n '\[50, ?100, ?200' apps/web/src/components/PersonalCenter.tsx || echo "OK: hardcoded array removed"
```

期望：`OK: hardcoded array removed`。

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/PersonalCenter.tsx apps/web/tests/personal-center-packages.test.tsx
git commit -m "feat(web): PersonalCenter reads point packages from API"
```

---

### Task 11: 改 `RechargeDialog.tsx` 用 hook

**Files:**
- Modify: `apps/web/src/components/RechargeDialog.tsx`

- [ ] **Step 1: 写失败测试 — 下单时展示 to-account 信息**

新建 `apps/web/tests/recharge-dialog.test.tsx`：

```tsx
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { __resetPointPackagesCache } from '../src/state/point-packages';

const mockFetch = vi.fn();
afterEach(() => { mockFetch.mockReset(); __resetPointPackagesCache(); });

import { RechargeDialog } from '../src/components/RechargeDialog';

describe('RechargeDialog', () => {
  it('shows "将到账 X 积分（送 Y），需支付 ¥Z" after creating order', async () => {
    mockFetch
      .mockResolvedValueOnce(new Response(JSON.stringify({
        packages: [{ id: 'pkg_200yuan', points: 20000, bonusPoints: 2000, priceCny: 20000, enabled: true, sortOrder: 20 }],
        currency: 'CNY', pointsPerCny: 100,
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        orderId: 'order_1', points: 20000, bonusPoints: 2000, priceCny: 20000, qrCode: 'qr_url',
      }), { status: 201 }));
    (globalThis as unknown as { fetch: typeof fetch }).fetch = mockFetch as unknown as typeof fetch;

    render(<RechargeDialog open packageId="pkg_200yuan" onClose={() => {}} />);
    await waitFor(() => screen.getByText(/将到账 20,?000 积分/));
    await waitFor(() => screen.getByText(/¥200/));
  });
});
```

- [ ] **Step 2: 跑测试 — 期望失败**

```bash
pnpm --filter @taolong/web test recharge-dialog.test.tsx
```

期望：组件仍渲染硬编码，或下单后没显示到账信息。

- [ ] **Step 3: 改 `RechargeDialog.tsx`**

定位 `apps/web/src/components/RechargeDialog.tsx`，把硬编码 6 档数组替换为：

```tsx
import { usePointPackages } from '../state/point-packages';

function RechargeDialog({ open, packageId, onClose }: { open: boolean; packageId: string | null; onClose: () => void }) {
  const { packages, isLoading } = usePointPackages();
  const [order, setOrder] = useState<{ orderId: string; points: number; bonusPoints: number; priceCny: number; qrCode?: string } | null>(null);

  const pkg = packages.find((p) => p.id === packageId) ?? null;

  useEffect(() => {
    if (!open || !pkg) { setOrder(null); return; }
    void fetch('/api/points/recharge/order', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ packageId: pkg.id, paymentMethod: 'alipay' }),
    })
      .then((r) => r.json())
      .then((o) => setOrder(o));
  }, [open, pkg]);

  if (!open) return null;
  if (isLoading) return <Spinner />;
  if (!pkg) return <Error>套餐不存在</Error>;
  return (
    <div role="dialog">
      <h2>充值</h2>
      <p>将到账 {pkg.points.toLocaleString()} 积分{pkg.bonusPoints > 0 ? `（送 ${pkg.bonusPoints.toLocaleString()}）` : ''}，需支付 ¥{(pkg.priceCny / 100).toFixed(0)}</p>
      {order?.qrCode && <img alt="扫码支付" src={order.qrCode} />}
      <button onClick={onClose}>关闭</button>
    </div>
  );
}
```

- [ ] **Step 4: 跑测试 — 期望 PASS**

```bash
pnpm --filter @taolong/web test recharge-dialog.test.tsx
```

期望：`1 passed`。

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/RechargeDialog.tsx apps/web/tests/recharge-dialog.test.tsx
git commit -m "feat(web): RechargeDialog uses point packages API"
```

---

## Day 3 — 入口 header + HomePage

### Task 12: AvatarMenu 加"当前积分 chip + 充值按钮"

**Files:**
- Modify: `apps/web/src/components/AvatarMenu.tsx`

- [ ] **Step 1: 写失败测试**

新建 `apps/web/tests/avatar-menu-points-chip.test.tsx`：

```tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/state/auth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'p@x.test', pointsBalance: 1234 } }),
}));

import { AvatarMenu } from '../src/components/AvatarMenu';

describe('AvatarMenu', () => {
  it('shows balance chip and 充值 button when logged in', () => {
    render(<AvatarMenu />);
    expect(screen.getByText(/1,234/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /充值/ })).toBeInTheDocument();
  });
});

describe('AvatarMenu not logged in', () => {
  it('renders nothing', () => {
    vi.doMock('../src/state/auth', () => ({ useAuth: () => ({ user: null }) }));
    const { container } = render(<AvatarMenu />);
    expect(container).toBeEmptyDOMElement();
  });
});
```

- [ ] **Step 2: 跑测试 — 期望失败**

```bash
pnpm --filter @taolong/web test avatar-menu-points-chip.test.tsx
```

期望：找不到"充值"按钮。

- [ ] **Step 3: 改 `AvatarMenu.tsx`**

定位 `apps/web/src/components/AvatarMenu.tsx` 中渲染头像按钮的 JSX（约行 380–410）。在头像按钮**左侧**插入：

```tsx
import { useState } from 'react';
import { RechargeDialog } from './RechargeDialog';

// 在 AvatarMenu 函数组件内：
const [rechargeOpen, setRechargeOpen] = useState(false);
const { user } = useAuth();

return (
  <div className="avatar-menu">
    {user && (
      <button
        type="button"
        className="points-chip"
        onClick={() => setRechargeOpen(true)}
        aria-label="当前积分，点击充值"
      >
        {user.pointsBalance.toLocaleString()} {t('auth.points')}
      </button>
    )}
    {/* ... 原头像按钮 / 下拉 ... */}
    <RechargeDialog open={rechargeOpen} packageId="pkg_100yuan" onClose={() => setRechargeOpen(false)} />
  </div>
);
```

复用现有 t() i18n；按钮样式复用 `--accent-soft` 类（grep `accent-soft` 找定义）；不要新增组件库。

- [ ] **Step 4: 跑测试 — 期望 PASS**

```bash
pnpm --filter @taolong/web test avatar-menu-points-chip.test.tsx
```

期望：`2 passed`。

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/AvatarMenu.tsx apps/web/tests/avatar-menu-points-chip.test.tsx
git commit -m "feat(web): add points chip and 充值 button to AvatarMenu"
```

---

### Task 13: 新建 `HomePage` + 拆分路由

**Files:**
- Create: `apps/web/app/page.tsx`
- Create: `apps/web/app/(protected)/[[...slug]]/page.tsx`
- Modify: `apps/web/src/components/EntryView.tsx`（如需暴露 HomePage）
- Create: `apps/web/src/components/HomePage.tsx`

- [ ] **Step 1: 写失败测试 — HomePage 未登录显示 hero；登录跳 /projects**

新建 `apps/web/tests/home-page.test.tsx`：

```tsx
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('../src/state/auth', () => ({
  useAuth: () => ({ user: null, initialized: true }),
}));

import { HomePage } from '../src/components/HomePage';

describe('HomePage', () => {
  it('shows hero, points explainer, FAQ, footer when not logged in', () => {
    render(<MemoryRouter><HomePage /></MemoryRouter>);
    expect(screen.getByText(/一句话，专业出图|淘龙|积分/)).toBeInTheDocument();
    expect(screen.getByText(/1 元 = 100 积分/)).toBeInTheDocument();
    expect(screen.getByText(/100 积分多少钱/)).toBeInTheDocument();
    expect(screen.getByText(/隐私政策/)).toBeInTheDocument();
  });

  it('navigates to /projects when logged in', async () => {
    vi.resetModules();
    vi.doMock('../src/state/auth', () => ({
      useAuth: () => ({ user: { id: 'u1', email: 'p@x.test' }, initialized: true }),
    }));
    const { HomePage: LoggedInHomePage } = await import('../src/components/HomePage');
    render(<MemoryRouter><LoggedInHomePage /></MemoryRouter>);
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/projects', { replace: true }));
  });
});
```

- [ ] **Step 2: 跑测试 — 期望失败**

```bash
pnpm --filter @taolong/web test home-page.test.tsx
```

期望：`HomePage` 模块未找到。

- [ ] **Step 3: 实现 `HomePage`**

新建 `apps/web/src/components/HomePage.tsx`：

```tsx
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '../state/auth';

export function HomePage() {
  const { user, initialized } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (initialized && user) {
      navigate('/projects', { replace: true });
    }
  }, [initialized, user, navigate]);

  if (!initialized) return <div data-testid="home-skeleton" />;

  return (
    <main className="home-page">
      <section className="hero">
        <h1>一句话，专业出图</h1>
        <p>淘龙 AI 把一句话变成可直接发布的视觉稿。</p>
        <button onClick={() => navigate('/signup')}>免费注册</button>
        <button onClick={() => navigate('/login')}>已有账号</button>
      </section>

      <section className="points-explainer">
        <h2>按次付费，简单透明</h2>
        <p>1 元 = 100 积分，按次扣费，平台统一配 AI 模型。</p>
        <button onClick={() => navigate('/recharge')}>去充值</button>
      </section>

      <section className="faq">
        <details>
          <summary>100 积分多少钱？</summary>
          <p>1 元 = 100 积分，1 次 AI 生成约 1 积分起。</p>
        </details>
      </section>

      <footer className="home-footer">
        <a>隐私政策</a>
        <a>用户协议</a>
        <a>联系客服</a>
      </footer>
    </main>
  );
}
```

新建 `apps/web/app/page.tsx`：

```tsx
'use client';
import { HomePage } from '../src/components/HomePage';
export default function Page() { return <HomePage />; }
```

把 `apps/web/app/[[...slug]]/page.tsx` 迁移到 `apps/web/app/(protected)/[[...slug]]/page.tsx`（route group，不改变 URL）：

```bash
mkdir -p 'apps/web/app/(protected)/[[...slug]]'
git mv apps/web/app/[[...slug]]/page.tsx 'apps/web/app/(protected)/[[...slug]]/page.tsx'
```

确保 Next.js 静态导出（`output: 'export'`）能识别这种结构（按 [home_spec.tech.route_structure] 应已支持）。

- [ ] **Step 4: 跑测试 — 期望 PASS**

```bash
pnpm --filter @taolong/web test home-page.test.tsx
```

期望：`2 passed`。

- [ ] **Step 5: Commit**

```bash
git add apps/web/app apps/web/src/components/HomePage.tsx apps/web/tests/home-page.test.tsx
git commit -m "feat(web): add HomePage and split routes with (protected) group"
```

---

## Day 4 — 迁移脚本

### Task 14: `replay-recharge.ts` + 单测

**Files:**
- Create: `apps/daemon/scripts/replay-recharge.ts`
- Create: `apps/daemon/tests/replay-recharge.test.ts`

- [ ] **Step 1: 写失败测试**

新建 `apps/daemon/tests/replay-recharge.test.ts`：

```ts
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { replayRecharge } from '../scripts/replay-recharge.js';
import {
  closeDatabase,
  createRechargeOrder,
  createUser,
  markOrderAndCreditPoints,
  openDatabase,
} from '../src/db.js';

describe('replay-recharge', () => {
  let dataDir: string;
  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-replay-'));
    openDatabase('/tmp/nonexistent-repo', { dataDir });
  });
  afterEach(() => { closeDatabase(); });

  function seedUserPaidOrder(userId: string, amountCny: number) {
    const db = openDatabase('/tmp/x', { dataDir });
    createUser(db, { email: `${userId}@x.test`, passwordHash: 'h', displayName: userId });
    const { orderId } = createRechargeOrder(db, userId, 'pkg_100yuan', 'alipay');
    // 把 amount 改回 100（模拟历史 paid 订单），并标记 paid
    db.prepare(`UPDATE recharge_orders SET status='paid', amount=? WHERE id=?`)
      .run(amountCny, orderId);
    return orderId;
  }

  it('credits extra (rate-1)*amount to a paid order', () => {
    const orderId = seedUserPaidOrder('u1', 100);
    const result = replayRecharge({ dataDir, dryRun: false });
    expect(result.ordersProcessed).toBe(1);
    const db = openDatabase('/tmp/x', { dataDir });
    const u = db.prepare(`SELECT points_balance FROM users WHERE id='u1'`).get() as { points_balance: number };
    // 原 paid 时旧逻辑入账 amount=100 积分；新逻辑补 100*99=9900，最终 10000
    expect(u.points_balance).toBe(10000);
    const o = db.prepare(`SELECT replayed_at, replay_notes FROM recharge_orders WHERE id=?`).get(orderId) as { replayed_at: number; replay_notes: string };
    expect(o.replayed_at).toBeGreaterThan(0);
    expect(o.replay_notes).toMatch(/99/);
  });

  it('idempotent on second run', () => {
    seedUserPaidOrder('u2', 100);
    replayRecharge({ dataDir, dryRun: false });
    replayRecharge({ dataDir, dryRun: false });
    const db = openDatabase('/tmp/x', { dataDir });
    const tx = db.prepare(`SELECT COUNT(*) as c FROM point_transactions WHERE user_id='u2' AND description='汇率修正补发'`).get() as { c: number };
    expect(tx.c).toBe(1);
  });

  it('dry-run does not write', () => {
    seedUserPaidOrder('u3', 100);
    const r = replayRecharge({ dataDir, dryRun: true });
    expect(r.totalCredit).toBe(9900);
    const db = openDatabase('/tmp/x', { dataDir });
    const o = db.prepare(`SELECT replayed_at FROM recharge_orders WHERE status='paid' AND user_id='u3'`).get() as { replayed_at: number | null };
    expect(o.replayed_at).toBeNull();
  });

  it('no-op when no pending paid orders', () => {
    const r = replayRecharge({ dataDir, dryRun: false });
    expect(r.ordersProcessed).toBe(0);
    expect(r.totalCredit).toBe(0);
  });
});
```

- [ ] **Step 2: 跑测试 — 期望失败**

```bash
pnpm --filter @taolong/daemon test replay-recharge.test.ts
```

期望：模块未找到。

- [ ] **Step 3: 实现脚本**

新建 `apps/daemon/scripts/replay-recharge.ts`：

```ts
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  addRechargePoints,
  closeDatabase,
  getAppConfig,
  openDatabase,
  type SqliteDb,
} from '../src/db.js';

export interface ReplayResult {
  ordersProcessed: number;
  totalCredit: number;
  dryRun: boolean;
}

interface DbRow { id: string; user_id: string; amount: number }

export function replayRecharge(opts: { dataDir: string; dryRun: boolean }): ReplayResult {
  const db = openDatabase('/tmp/replay-root', { dataDir: opts.dataDir });
  try {
    const rate = Number(getAppConfig(db, 'points_per_cny') ?? 100);
    const bonus = rate - 1;
    const orders = db.prepare(
      `SELECT id, user_id, amount FROM recharge_orders
       WHERE status='paid' AND replayed_at IS NULL`,
    ).all() as DbRow[];

    let totalCredit = 0;
    if (!opts.dryRun) {
      db.transaction(() => {
        for (const o of orders) {
          const extra = Math.round(o.amount * bonus);
          addRechargePoints(
            db,
            o.user_id,
            extra,
            '汇率修正补发',
            { orderId: o.id, oldAmount: o.amount, replayRate: bonus },
          );
          db.prepare(
            `UPDATE recharge_orders
             SET replayed_at = ?, replay_notes = ?
             WHERE id = ?`,
          ).run(Date.now(), `补发 ${bonus} 倍`, o.id);
          db.prepare(
            `INSERT INTO notification_queue (id, user_id, kind, title, body, created_at)
             VALUES (?, ?, 'system', ?, ?, ?)`,
          ).run(
            `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            o.user_id,
            '积分汇率修复说明',
            `亲爱的用户，淘龙修复了积分与人民币的换算比例（1 元 = 100 积分）。系统已自动为您补发 ${extra} 积分。如有疑问请联系客服。`,
            Date.now(),
          );
          totalCredit += extra;
        }
      })();
    } else {
      for (const o of orders) {
        totalCredit += Math.round(o.amount * bonus);
      }
    }
    return { ordersProcessed: orders.length, totalCredit, dryRun: opts.dryRun };
  } finally {
    closeDatabase();
  }
}

// CLI entry
async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const dataDir = process.env.OD_DATA_DIR
    ?? path.join(process.cwd(), '.od');
  const result = replayRecharge({ dataDir, dryRun });
  console.log(
    `[replay] orders=${result.ordersProcessed} total_credit=${result.totalCredit} dry_run=${result.dryRun} data_dir=${dataDir}`,
  );
}

const isDirect = process.argv[1]?.endsWith('replay-recharge.ts');
if (isDirect) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
```

确认 `notification_queue` 表已存在（grep `CREATE TABLE notification_queue`）；不存在则脚本需先建表（**不在本期范围**，spec §9 假设存在；如缺则本周开工前临时补一个最小 `notification_queue` 表迁移）。

- [ ] **Step 4: 跑测试 — 期望 PASS**

```bash
pnpm --filter @taolong/daemon test replay-recharge.test.ts
```

期望：`4 passed`。

- [ ] **Step 5: Commit**

```bash
git add apps/daemon/scripts/replay-recharge.ts apps/daemon/tests/replay-recharge.test.ts
git commit -m "feat(daemon): add replay-recharge CLI with dry-run"
```

---

### Task 15: 本地预演（人工 + 自动化）

**Files:** （不提交，仅本地演练）

- [ ] **Step 1: 备份当前 SQLite**

```bash
cp -p .od/app.sqlite .od/app.sqlite.pre-v8
```

- [ ] **Step 2: 启动 daemon，验启动日志**

```bash
pnpm --filter @taolong/daemon build
OD_DATA_DIR=$(pwd)/.od pnpm tools-dev run daemon --daemon-port 17456 --web-port 17573 &
sleep 5
grep '[config]' .tmp/tools-dev/*/daemon.log | tail -5
```

期望：`[config] points_per_cny=100 currency=CNY`。

- [ ] **Step 3: 干跑迁移**

```bash
pnpm tsx apps/daemon/scripts/replay-recharge.ts --dry-run
```

期望：`[replay] orders=N total_credit=X dry_run=true data_dir=...`。

把 N / X 报告给运营，等签字。

- [ ] **Step 4: 真跑（待运营签字后）**

```bash
pnpm tsx apps/daemon/scripts/replay-recharge.ts
```

期望：`[replay] orders=N total_credit=X dry_run=false`。

- [ ] **Step 5: 核对 1 个用户**

```bash
sqlite3 .od/app.sqlite "SELECT u.email, u.points_balance FROM users u WHERE u.id IN (SELECT user_id FROM recharge_orders WHERE status='paid' AND replayed_at IS NOT NULL LIMIT 1);"
```

期望：余额 = 充值 amount × rate。

---

## Day 5 — E2E + 上线

### Task 16: Playwright 端到端测试

**Files:**
- Create: `e2e/ui/points-packages-flow.test.ts`

- [ ] **Step 1: 写失败测试**

新建 `e2e/ui/points-packages-flow.test.ts`：

```ts
import { expect, test } from '@playwright/test';

test.describe('points packages flow', () => {
  test('full cycle: list → order → notify → replay → list still works', async ({ page, request }) => {
    // 1. 登录（用 e2e fixtures，见 ui/entry-configuration-flows.test.ts 的 auth 模式）
    await page.goto('/login');
    await page.getByLabel('Email').fill(`e2e-${Date.now()}@x.test`);
    await page.getByLabel('Password').fill('TestPass123!');
    await page.getByRole('button', { name: /注册|sign up/i }).click();
    await expect(page).toHaveURL(/\/projects/);

    // 2. 拉 packages 接口
    const res = await request.get('/api/points/packages');
    expect(res.ok()).toBeTruthy();
    const { packages, pointsPerCny } = await res.json();
    expect(packages.length).toBeGreaterThanOrEqual(4);
    expect(pointsPerCny).toBe(100);

    // 3. 下单
    const orderRes = await request.post('/api/points/recharge/order', {
      data: { packageId: 'pkg_100yuan', paymentMethod: 'alipay' },
    });
    expect(orderRes.status()).toBe(201);
    const order = await orderRes.json();
    expect(order.points).toBe(10000);
    expect(order.priceCny).toBe(10000);

    // 4. mock 支付宝 notify
    const notifyRes = await request.post('/api/points/recharge/notify', {
      form: {
        out_trade_no: order.orderId,
        trade_no: `e2e_${Date.now()}`,
        trade_status: 'TRADE_SUCCESS',
      },
    });
    expect(notifyRes.status()).toBe(200);

    // 5. 验余额（通过 GET /api/auth/me 或 /api/points/balance，参考现有端点）
    const meRes = await request.get('/api/auth/me');
    const me = await meRes.json();
    expect(me.pointsBalance).toBe(10000);

    // 6. 跑迁移脚本（通过 fetch 执行 daemon API 或 shell；本期通过子进程调用 replay-recharge CLI）
    // 假设 test harness 提供 daemonPort 环境变量
    const { execFile } = await import('node:child_process');
    const { promisify } = await import('node:util');
    const execFileAsync = promisify(execFile);
    const dataDir = process.env.OD_E2E_DATA_DIR ?? `e2e/ui/.od-data/e2e-flow`;
    const out = await execFileAsync('pnpm', [
      'tsx', 'apps/daemon/scripts/replay-recharge.ts',
    ], { env: { ...process.env, OD_DATA_DIR: dataDir } });
    expect(out.stdout).toMatch(/dry_run=false/);

    // 7. 再验余额（仍是同一订单，不重复补发）
    const me2 = await (await request.get('/api/auth/me')).json();
    expect(me2.pointsBalance).toBe(10000);
  });

  test('PersonalCenter renders 4 packages from API, not hardcoded', async ({ page }) => {
    await page.goto('/');
    // 假设未登录会显示 HomePage；登录后再访问 /settings 或 /personal
    // 直接用 fetch 验证后端
    const res = await page.request.get('/api/points/packages');
    const body = await res.json();
    expect(body.packages.map((p: { id: string }) => p.id))
      .toEqual(['pkg_100yuan', 'pkg_200yuan', 'pkg_500yuan', 'pkg_1000yuan']);
  });
});
```

- [ ] **Step 2: 跑测试 — 期望失败（首次实现，预期多处失败，按修一项重跑）**

```bash
pnpm exec playwright test -c e2e/playwright.config.ts e2e/ui/points-packages-flow.test.ts
```

- [ ] **Step 3: 调试到 PASS**

按 `[systematic-debugging]` skill 的方式调试：
1. 启动日志里有 `[config]` 吗？没有 → Day 1 任务没真正迁移；回到 Task 1。
2. notify 之后余额还是 0？→ 检查 `markOrderAndCreditPoints` 是否被新签名调用；回 Task 8。
3. replay 之后余额还是 10000？→ 确认 `replayed_at IS NULL` 守卫 + order.status='paid'。

- [ ] **Step 4: 跑全部 UI 套件验回归**

```bash
pnpm exec playwright test -c e2e/playwright.config.ts
```

期望：所有既有用例仍 PASS。

- [ ] **Step 5: Commit**

```bash
git add e2e/ui/points-packages-flow.test.ts
git commit -m "test(e2e): add points-packages end-to-end flow"
```

---

### Task 17: 上线 checklist + 回滚预案（人工）

**Files:** （无提交，仅操作）

- [ ] **Step 1: 备份生产 DB**

```bash
ssh prod 'cp /var/lib/taolong/app.sqlite /var/lib/taolong/app.sqlite.pre-v8'
```

- [ ] **Step 2: 部署新 daemon**

```bash
git tag v0.6.0-billing-fix
pnpm --filter @taolong/daemon deploy:prod
```

保留旧进程直到新进程 health check 通过：

```bash
curl http://prod/api/health
```

- [ ] **Step 3: 验启动日志**

```bash
ssh prod 'tail -100 /var/log/taolong/daemon.log | grep "\[config\]"'
```

期望：`[config] points_per_cny=100 currency=CNY`。

- [ ] **Step 4: 干跑 + 运营签字**

```bash
ssh prod 'pnpm tsx apps/daemon/scripts/replay-recharge.ts --dry-run'
```

报告 `orders=X total_credit=Y` 给运营，等运营在群里回复"go"。

- [ ] **Step 5: 真跑 + 站内信**

```bash
ssh prod 'pnpm tsx apps/daemon/scripts/replay-recharge.ts'
```

确认 notification_queue 表有新行。

- [ ] **Step 6: 监控首 1 小时**

```bash
ssh prod 'grep -E "5[0-9]{2}" /var/log/taolong/daemon.log | wc -l'
ssh prod 'journalctl -u taolong --since "1 hour ago" | grep -E "POST /api/points/recharge/order (4|5)[0-9]{2}"'
```

阈值：5xx > 5 / 分钟，或 recharge/order 4xx/5xx 比例 > 5% → 触发 P0 响应（回滚见 §8.2）。

- [ ] **Step 7: 回滚预案（仅 P0 时执行）**

数据层：`cp /var/lib/taolong/app.sqlite.pre-v8 /var/lib/taolong/app.sqlite && systemctl restart taolong`。
代码层：`git checkout v0.6.0-billing-fix~1 && pnpm tools-pack restart daemon`。
`replay` 操作不回滚。

---

## Self-Review Checklist（实施者自检用）

- [ ] 每个任务都给出完整代码，无 TBD/TODO。
- [ ] 文件路径全部精确。
- [ ] 函数签名一致：`createRechargeOrder(db, userId, packageId, paymentMethod)` + `markOrderAndCreditPoints(db, orderId, alipayTradeNo?)` + `usePointPackages()` + `PointPackage` contract。
- [ ] TDD 顺序：每个 Task 都是测试先写。
- [ ] 范围外项未引入：OAuth、CRUD admin、视频、worker。
- [ ] git commit 都不含 `Co-authored-by`。
- [ ] AGENTS.md 边界：`apps/web/**` 不 import `apps/daemon/src/**`；tests 不进 src/；contracts 是纯 TS。

---

## Handoff

Plan 完成并保存到 `docs/superpowers/plans/2026-06-18-points-currency-fix-and-landing-entry.md`。

**两种执行方式**：
1. **Subagent-Driven（推荐）** — 每 Task 派一个新 subagent + 两阶段 review + 快速迭代。
2. **Inline Execution** — 当前 session 用 executing-plans 顺序执行，checkpoint 批量评审。

**选哪种？**
