# Spec · 积分计费货币化修复 + 配套首页/付费入口

- **Date**: 2026-06-18
- **Owner**: 平台运营方（单 full-stack）
- **Status**: Draft → 待用户审
- **Driver**: `开发需求.ini` 的 `[tickets.points_currency]`（已 code-核实）
- **Scope window**: 1 周（5 个工作日）
- **Lane**: 默认 code/tests（涉及 contract 改动时走 contract lane）

---

## 1. 背景与问题

### 1.1 业务模型

平台统一配 AI 模型；C 端邮箱注册/登录 → 充值积分 → 按次扣费（详见 `开发需求.ini [business_model]`）。**C 端零 API Key**。

### 1.2 当前事实（已 code-核实，2026-06-18）

| 位置 | 现状 |
|------|------|
| `apps/web/src/components/PersonalCenter.tsx:407` | 硬编码 `[50, 100, 200, 500, 1000, 2000]`，单位"积分" |
| `apps/daemon/src/auth-routes.ts:357-363` | 把同一 `amount` 原封当 `total_amount` 传给支付宝 |
| `apps/daemon/src/payments.ts:113` | 注释自承 `// points (will be converted by Alipay if needed)`，实际无换算 |
| `apps/daemon/src/db.ts:1718` | `recharge_orders.amount` 单列无换算信息 |
| `apps/daemon/src/db.ts:2416` | `markOrderAndCreditPoints` 直接把 `order.amount` 入账，无 audit |

**结果**：用户充 100 积分 = 支付宝收 100 元 = 到账 100 积分。**1 积分 = 1 元**。
- 若产品设计是 1 元 = 100 积分：用户被少发 99 倍。
- 若产品设计是 1 积分 = 1 元：定价过贵，无市场竞争力。

无论哪种假设，都构成钱/合规双输。已确认产品决策：**1 元 = 100 积分**（fix 锚定）。

### 1.3 用户决策记录

| 问题 | 答案 |
|------|------|
| 北极星指标 | "全部"（不可能 → 强制收敛到 1 周 1 主线） |
| 人力 | 单 full-stack |
| 最迫切 | 钱/合规（积分计费货币化） |
| 1 周主线 | A：修积分计费 + 小首页/付费入口 |
| 汇率锚点 | 1 元 = 100 积分 |
| 历史数据策略 | 重算补偿 |
| 重算范围 | 全量 × 100 倍补发 |

---

## 2. 目标与非目标

### 2.1 DoD（功能性）

- 后端启动日志打出 `points_per_cny=100`，运维可验证。
- `GET /api/points/packages` 返回后端配置的套餐（前端不再硬编码）。
- `POST /api/points/recharge/order` 收 `packageId`（不再收 amount）；后端用 `price_cny / 100` 算 `total_amount` 传给支付宝。
- 订单写入 `recharge_orders` 时记录 `(points, bonus_points, price_cny, exchange_rate, currency, alipay_trade_no)`。
- 跑迁移脚本后，所有 `status='paid' AND replayed_at IS NULL` 的订单都补发 99 倍积分；脚本可重跑幂等。
- `PersonalCenter.tsx:407` 硬编码 `[50, 100, 200, 500, 1000, 2000]` **已删除**（grep 验证）。
- 入口 header 显示"当前积分 chip + 充值按钮"，未登录不渲染。
- `HomePage`（`apps/web/app/page.tsx`）存在：hero + 1 段积分说明 + 1 条 FAQ + footer 占位；登录用户自动跳 `/projects`。
- `GET /api/points/recharge/qr` 响应增加 `points / bonusPoints / priceCny` 字段（前端 RechargeDialog 用）。

### 2.2 非目标（明确划出）

1. 积分套餐后台 CRUD（`[home_spec.roadmap] r2` 完整版）—— 本期 4 档 seed。
2. 支付通道启停 UI 改版（admin 已有，不动）。
3. OAuth 第三方登录（`r_p1_02`）。
4. 自动备份（`r_p1_15`）。
5. 首页完整重构（`[home_spec.roadmap] r1–r7` 大部分）—— 本期只做最小化 4 块。
6. HowItWorks / SkillsPreview / Pricing grid 卡片。
7. 视频演示（`r_p0_02`、landing_roadmap r3）。
8. "积分不足统一拦截组件"（`r_p0_02`）—— 重要，跟计费修复解耦，下周做。
9. 站内信 worker / 通知系统（`r_p1_16`）—— 本期临时复用 SMTP 群发。
10. 多用户隔离审计（`[features.data_isolation.audit_todo] a1–a6`）—— 持续项，本期不动。
11. "高级 / 开发者"折叠（`[features.ai_models] r2`）—— 跟 Settings 重构绑，下周做。

---

## 3. 架构与组件

### 3.1 架构约束（继承自 `AGENTS.md`）

- 共享 DTO 改 `packages/contracts`，web/daemon 都从这取；纯 TS，无 Node/Next 依赖。
- 测试在 `apps/<pkg>/tests/`，**不**写到 `src/`。
- `apps/web/**` 禁止 import `apps/daemon/src/**`；跨进程走 HTTP + contracts。
- TS-first；不引入新 npm 依赖。
- git commit 不含 `Co-authored-by`。

### 3.2 数据层（Day 1）

**`apps/daemon/src/db.ts`**

新表：

```sql
CREATE TABLE point_packages (
  id            TEXT PRIMARY KEY,
  points        INTEGER NOT NULL,
  bonus_points  INTEGER NOT NULL DEFAULT 0,
  price_cny     INTEGER NOT NULL,  -- 单位：分
  enabled       INTEGER NOT NULL DEFAULT 1,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL
);

CREATE TABLE app_config (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
```

启动 seed（4 档，幂等用 `INSERT OR IGNORE`）：

| id | points | bonus | price_cny | sort |
|----|--------|-------|-----------|------|
| `pkg_100yuan`   | 10000  | 0    | 10000 | 10 |
| `pkg_200yuan`   | 20000  | 2000 | 20000 | 20 |
| `pkg_500yuan`   | 50000  | 6000 | 50000 | 30 |
| `pkg_1000yuan`  | 100000 | 15000 | 100000 | 40 |

启动配置写入：
```sql
INSERT OR REPLACE INTO app_config(key,value,updated_at) VALUES
  ('points_per_cny','100',strftime('%s','now')*1000),
  ('currency','CNY',strftime('%s','now')*1000);
```
启动日志：`console.log('[config] points_per_cny=100 currency=CNY')`。

| `recharge_orders` 加列 | `points / bonus_points / price_cny / exchange_rate / currency / alipay_trade_no / replayed_at / replay_notes` 8 列；默认 `price_cny/exchange_rate/currency` 与新汇率一致（100/CNY）；老 pending 订单新列默认 0 / NULL。详细 ALTER 由 Day 1 实施计划给出。 |

`createRechargeOrder` 改签名：
```ts
// 旧: createRechargeOrder(db, userId, amount, paymentMethod)
// 新:
createRechargeOrder(
  db, userId, packageId, paymentMethod,
): { orderId: string; priceCny: number; points: number; bonusPoints: number }
```
内部：查 `point_packages`（必须 enabled）→ INSERT 订单（含 8 个新列）→ 返回。

`markOrderAndCreditPoints` 改签名：
```ts
// 旧: markOrderAndCreditPoints(db, orderId, userId, amount)
// 新:
markOrderAndCreditPoints(db, orderId, alipayTradeNo?: string): void
```
内部：读订单 `points + bonus_points` → 调 `addRechargePoints(... points+bonus_points)` → 更新 `alipay_trade_no`；幂等（已 paid 跳过）。

### 3.3 API 层（Day 2）

**`packages/contracts/src/points.ts`**

```ts
export interface PointPackage {
  id: string;
  points: number;
  bonusPoints: number;
  priceCny: number;   // 单位：分
  enabled: boolean;
  sortOrder: number;
}

export interface PointPackageListResponse {
  packages: PointPackage[];
  currency: 'CNY';
  pointsPerCny: number;
}

export interface RechargeOrderRequest {
  packageId: string;
  paymentMethod: 'alipay' | 'wechat';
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

**`apps/daemon/src/auth-routes.ts`**

- `GET /api/points/packages`（需 `requireAuth`）→ 返回 `PointPackageListResponse`，从 DB 读 + JOIN `app_config`。
- `POST /api/points/recharge/order`（需 `requireAuth`）→ 收 `{packageId, paymentMethod}`：
  - 查 `point_packages`（enabled=1）；未找到 → 400。
  - 写订单（含 8 个新列）。
  - 调 `createAlipayTrade(orderId, priceCny/100, ...)` 或 `createWechatPayTrade(orderId, priceCny, ...)`（微信用分制）。
  - 返回 `RechargeOrderResponse`。
- `GET /api/points/recharge/qr` 响应加 `points/bonusPoints/priceCny`（前端展示）。
- `POST /api/points/recharge/notify` 验签逻辑不变；回调成功时记录 `alipay_trade_no` 并调 `markOrderAndCreditPoints`。

**`apps/daemon/src/payments.ts`**

不动函数签名；调用方（`auth-routes.ts`）传入**人民币金额**（不是积分）即可。注释 `// points (will be converted by Alipay if needed)` 删除。

### 3.4 前端（Day 2-3）

**`apps/web/src/state/point-packages.tsx`**（新）

- `usePointPackages()` hook：拉 `/api/points/packages`；5 分钟 revalidate；返回 `{ packages, currency, pointsPerCny, isLoading, error, refresh }`。
- 内部用 module-level 缓存 + timestamp；不引入 react-query（避免新依赖）。

**`apps/web/src/components/PersonalCenter.tsx:407`**

- 删硬编码 `[50, 100, 200, 500, 1000, 2000]`。
- 改用 `usePointPackages()`；loading → skeleton；error → toast"积分套餐加载失败，请稍后重试"。
- 渲染"10000 积分（送 0）¥100"。

**`apps/web/src/components/RechargeDialog.tsx`**

- 同样改用 `usePointPackages()`，不再传 6 档硬编码。
- 订单创建后展示"将到账 10000 积分（送 0），需支付 ¥100"。

**入口 header = `apps/web/src/components/AvatarMenu.tsx`（avatar 按钮 + 下拉）**

- 紧邻用户头像：`余额 chip`（显示 `user.pointsBalance` 积分）+ `充值` outline 按钮。
- 点击充值 → 打开 `RechargeDialog`。
- 未登录：完全不渲染（用 `useAuth().user` 守卫）。

### 3.5 HomePage（Day 3）

**路由结构改动**（按 `开发需求.ini [home_spec.tech.route_structure]`）：

- 当前：`apps/web/app/[[...slug]]/page.tsx` → `ClientApp`。
- 目标：
  - `apps/web/app/page.tsx` → `HomePage`（新增）。
  - `apps/web/app/(protected)/[[...slug]]/page.tsx` → `ClientApp`（route group，不进 URL）。

**`HomePage` 区块（最小化）**：

1. **Hero**：标题 = "一句话，专业出图"（ini `hero_headline` 已定），副标题沿用。CTA「免费注册」/「已有账号」→ `LoginGate`。
2. **积分说明（新增）**：1 段话，"1 元 = 100 积分，按次扣费，平台统一配 AI 模型"。按钮「去充值」→ `RechargeDialog`。
3. **FAQ（新增 1 条）**："100 积分多少钱？1 元 = 100 积分，1 次 AI 生成约 1 积分起"。折叠面板，**不**引入新组件库。
4. **Footer 占位**：含《隐私政策》《用户协议》《联系客服》占位文字。

**守卫**（按 `开发需求.ini [home_spec.tech.client_guard]`，因 `output: 'export'` 不支持 middleware）：

- `useAuth().initialized=false` → skeleton。
- `useAuth().user` 存在 → `navigate('/projects', { replace: true })`。
- 未登录 → 显示 HomePage。

**SSR**：保持客户端渲染（与 `client-app.tsx` 一致，避免 hydration mismatch）。

### 3.6 迁移脚本（Day 4）

**`apps/daemon/scripts/replay-recharge.ts`**（不入 src/，一次性 CLI）

```ts
// 伪代码（具体实现见实施计划）
async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const db = openDb();                 // 复用 daemon 的 db 打开方式
  const rate = Number(getAppConfig(db, 'points_per_cny')); // = 100
  const orders = db.prepare(
    `SELECT id, user_id, amount FROM recharge_orders
     WHERE status='paid' AND replayed_at IS NULL`
  ).all();

  let totalCredit = 0;
  let affectedUsers = 0;
  for (const o of orders) {
    const creditExtra = o.amount * (rate - 1); // = amount * 99
    if (dryRun) {
      console.log(`[dry-run] order=${o.id} user=${o.user_id} credit_extra=${creditExtra}`);
    } else {
      db.transaction(() => {
        addRechargePoints(db, o.user_id, creditExtra,
          '汇率修正补发',
          { orderId: o.id, oldAmount: o.amount, replayRate: rate - 1 });
        db.prepare(
          `UPDATE recharge_orders SET replayed_at=?, replay_notes=? WHERE id=?`
        ).run(Date.now(), `补发 ${rate-1} 倍`, o.id);
        enqueueNotification(db, o.user_id,
          '积分汇率修复说明',
          `亲爱的用户，淘龙修复了积分与人民币的换算比例（1 元 = 100 积分）。系统已自动为您补发 ${creditExtra} 积分。如有疑问请联系客服。`);
      })();
    }
    totalCredit += creditExtra;
    affectedUsers += 1;
  }
  console.log(`[replay] orders=${orders.length} users=${affectedUsers} total_credit=${totalCredit} dry_run=${dryRun}`);
}
```

- 幂等：`replayed_at IS NULL` 守卫 + 脚本可重跑。
- 干跑：`--dry-run` 只打印不写库。
- 通知：跑完后给每个受影响的 user 写一条 `notification_queue`（title="积分汇率修复说明"，body="亲爱的用户，淘龙修复了积分与人民币的换算比例（1 元 = 100 积分）。系统已自动为您补发 {{credit_extra}} 积分。如有疑问请联系客服。"）。fallback 走 SMTP 群发：发件人 `noreply@ai.taolong.com`，主题"积分汇率修复说明"，正文同上。

---

## 4. 关键流程

### 4.1 充值流程（新版）

```
[C 端]                  [web]                    [daemon]                 [Alipay]
  │                       │                          │                       │
  ├─点击"充值"───────────►│                          │                       │
  │                       │  GET /api/points/packages│                       │
  │                       ├─────────────────────────►│                       │
  │                       │  ◄── {packages: [...]}  │                       │
  │  显示 4 档            │                          │                       │
  ├─选 100 元档──────────►│                          │                       │
  │                       │ POST /api/points/recharge/order                  │
  │                       │  {packageId, paymentMethod}                     │
  │                       ├─────────────────────────►│                       │
  │                       │                          │ 查 packages, 写订单   │
  │                       │                          │ alipay.trade.precreate│
  │                       │                          ├──────────────────────►│
  │                       │                          │ ◄── qr_code           │
  │                       │  ◄── {orderId, qrCode}   │                       │
  │  显示扫码              │                          │                       │
  ├─支付宝扫码付款──────────────────────────────────────────────────────────►│
  │                                                                       │
  │  ◄───────────Alipay 异步回调 notify_url───────────────────────────────┤
  │                       │                          │  ◄── POST /api/points/recharge/notify
  │                       │                          │  markOrderAndCreditPoints
  │                       │                          │  入账 points+bonus
  │                       │                          │  写 alipay_trade_no
  │                       │  ◄── GET /api/points/balance
  │  显示新余额           │                          │
```

### 4.2 迁移流程

```
[operator]              [daemon cli]                 [SQLite]
  │                          │                          │
  ├─cp app.sqlite .pre-v8───►│                          │  (备份)
  │                          │                          │
  ├─./replay-recharge --dry-run                           │
  │                          ├─────────────────────────►│  SELECT paid+未replay
  │                          │  ◄── [orders, total]    │
  │  看到"将补发 X 积分给 Y 用户"                           │
  │                          │                          │
  ├─确认后 ./replay-recharge                             │
  │                          ├─────────────────────────►│  对每订单事务
  │                          │  addRechargePoints(99x) │
  │                          │  写 replayed_at          │
  │                          │  写 notification_queue   │
  │                          │  ◄── done                │
  │  ◄── summary            │                          │
```

---

## 5. 风险与缓解

| # | 风险 | 可能 | 影响 | 缓解 |
|---|------|------|------|------|
| R1 | 老用户看到余额突然 ×100，怀疑被多扣款 | 高 | 高 | 站内信明示"修复汇率，已补发"；运营提前备客服话术 |
| R2 | 迁移脚本跑一半断电 | 中 | 高 | 写库走 `db.transaction()`；`replayed_at IS NULL` 守卫，脚本可重跑幂等 |
| R3 | 前端缓存 packages，套餐改了用户看不到 | 中 | 中 | 5 分钟 revalidate + 充值按钮点击时强制 revalidate |
| R4 | 支付宝回调验签失败 | 低 | 高 | Day 4 预演里 mock 一次完整回调；`out_trade_no` 字段未改，向后兼容 |
| R5 | `point_packages` 被 admin 误删 | 低 | 中 | seed 用 `INSERT OR IGNORE`；UI 隐藏"删档位"按钮（本期不做，记 backlog） |
| R6 | 入口 header 加 chip 破坏 topbar | 中 | 低 | 复用现有头像右侧布局，chip `--accent-soft` 不抢色；e2e 截图对比 |
| R7 | 站内信系统没就绪 | 中 | 中 | 优先 `notification_queue` 表；fallback SMTP 群发 |
| R8 | 1 元=100 积分这个汇率定错 | 低 | 极高 | 汇率存 `app_config` 表，**改一行 SQL 即可调整**；代码不写死 |

---

## 6. 验收

### 6.1 功能验收

- [ ] 后端启动日志打出 `points_per_cny=100`。
- [ ] 单元测试：`packageId=10000 积分档`（100 元）→ 下游 `total_amount=100.00` 元。
- [ ] `recharge_orders` JOIN `point_transactions` 可凑出 `(积分: points+bonus_points, 元: price_cny/100, 汇率: exchange_rate, 订单号: id, 支付宝流水号: alipay_trade_no)` 五元组。
- [ ] `replay-recharge` 跑完后，1 个 paid 订单 amount=100 的用户：原余额 100 不变；`addRechargePoints` 入账 `100 * 99 = 9900`；最终余额 10000（= 100 × 100）。`replayed_at` 不为空，`point_transactions.kind='recharge_replay'` 存在。
- [ ] `PersonalCenter.tsx:407` 硬编码 `[50,100,200,500,1000,2000]` **已删除**（grep 验证）。
- [ ] 入口 header：未登录不渲染；登录后渲染余额+按钮。
- [ ] HomePage：未登录显示 hero + 积分说明 + FAQ；登录后跳 /projects。

### 6.2 非功能验收

- [ ] `pnpm guard` 通过。
- [ ] `pnpm typecheck` 通过。
- [ ] `pnpm --filter @taolong/daemon test` 通过。
- [ ] `pnpm --filter @taolong/web test` 通过。
- [ ] `e2e/tests/points-packages-flow.spec.ts` 在隔离 namespace 下通过。
- [ ] 改动文件按 AGENTS.md 落位：`apps/daemon/src/`、`apps/web/src/`、`packages/contracts/src/`、`e2e/tests/`；**无**跨界 import。
- [ ] 无新 `.js`/`.mjs`/`.cjs` 文件。
- [ ] git commit 不含 `Co-authored-by`。

### 6.3 运营验收

- [ ] dry-run 输出"将补发 X 积分给 Y 用户，总额 Z 元"——运营签字。
- [ ] 站内信模板已审（"修复汇率，为您补发 X 积分"，不能写"系统错误"）。
- [ ] 客服话术 FAQ 已就绪。

---

## 7. 实施排期

| Day | 模块 | 文件 / 关键交付 |
|-----|------|-----------------|
| 1 | 数据层 | `apps/daemon/src/db.ts`：新表、新列、新 seed、启动日志；`apps/daemon/tests/db-migrations.test.ts` |
| 2 | API + 前端数据 | `packages/contracts/src/points.ts`；`apps/daemon/src/auth-routes.ts`、`payments.ts` 注释清理；`apps/web/src/state/point-packages.tsx`；`PersonalCenter.tsx` 改接口；`apps/daemon/tests/points-packages.test.ts` |
| 3 | 前端 + HomePage | 入口 header chip；`apps/web/app/page.tsx` + `(protected)/[[...slug]]/page.tsx`；`apps/web/tests/header-points-chip.test.tsx`、`home-page.test.tsx` |
| 4 | 迁移 + 预演 | `apps/daemon/scripts/replay-recharge.ts`；`apps/daemon/tests/replay-recharge.test.ts`；本地干跑+真跑 |
| 5 | E2E + 上线 | `e2e/tests/points-packages-flow.spec.ts`；备份+部署+监控 |

---

## 8. 上线 & 回滚

### 8.1 上线 checklist

- [ ] 备份生产 SQLite（`OD_DATA_DIR=/var/lib/taolong` → `app.sqlite.pre-v8`）。
- [ ] 部署新 daemon，保留老进程直到新进程 health check 通过。
- [ ] 启动日志确认 `points_per_cny=100`。
- [ ] `replay-recharge --dry-run` → 运营确认总额。
- [ ] 运营确认后真跑。
- [ ] 站内信通知用户。
- [ ] 监控首 1 小时 5xx + `/api/points/recharge/order` 4xx/5xx 比例。

### 8.2 回滚预案

- 数据层：保留 `app.sqlite.pre-v8` 备份。
- 代码：原分支 tag `v0.6.0-billing-fix`；如 P0 问题 2 分钟内切回老进程。
- `replay` 操作**不**回滚（一旦发站内信，回滚让用户再次困惑）。如必须：写反向 `replay-revert` 脚本（不在本期范围）。

---

## 9. 开放问题

无（用户已确认：1 元=100 积分 / 全量×100 倍补发 / 1 周主线 A）。

---

## 10. 变更记录

| 日期 | 作者 | 内容 |
|------|------|------|
| 2026-06-18 | 单 full-stack | 初稿（基于 brainstorming 3 段对话） |
