# Spec · r_p0_02 积分预扣 + 退还 + 导出扣费 + 媒体扣费

- **Date**: 2026-06-19
- **Owner**: 单 full-stack（前后端都动）
- **Status**: Done (2026-06-21)
- **Driver**: `开发需求.ini [c_end_roadmap] r_p0_02` + `[c_end_gaps.account_gaps] g6_low_points_modal`
- **Scope window**: 0.5–1 个工作日（不超过 1 天）
- **Lane**: 默认 code/tests；**含 1 处 contract 变更**（`packages/contracts` 新增 `PointsRefundReason` 联合类型 + `POST /api/points/refund` 响应 schema；需走 contract review lane）
- **Upstream state map**: 已 code-核实（见 §1.2）

---

## 1. 背景与问题

### 1.1 业务模型

`r_p0_02` 写："积分不足统一拦截组件（生成/导出按 costPerCall 预扣）"。这是 `开发需求.ini` 在 `mode_server_saas` 下的硬需求 —— C 端用户不能"开了 AI 调用才发现余额不够"，也不能"AI 失败白扣积分"。

### 1.2 现状事实（已 code-核实，2026-06-19）

#### 1.2.1 已实现的（继承 r_p0_01 + r_p0_24 的成果）

| 位置 | 现状 |
|------|------|
| `apps/daemon/src/server.ts:7944-7977` `resolveProxyAuthAndConfig` | 余额 < `costPerCall` → **402 INSUFFICIENT_POINTS** 直接拦截；不会发到上游 AI |
| `apps/daemon/src/server.ts:7979-7988` `consumePointsForCall` | 在 `fetch` 上游**之前** `deductPoints`（= 预扣） |
| `apps/daemon/src/server.ts:7990, 8084, 8178, 8289, 8387` | 5 条 proxy 路由（anthropic / openai / azure / google / ollama）都接 `consumePointsForCall` |
| `apps/daemon/src/auth-routes.ts:301-328` | 有 `POST /api/points/deduct`（内部用） |
| `apps/web/src/state/lowPointsBus.ts:53-66` `isLowPointsError` | substring 匹配 `积分不足` / `insufficient points` |
| `apps/web/src/providers/daemon.ts:426` | 错误流里调 `isLowPointsError` + `notifyLowPoints()` |
| `apps/web/src/state/lowPointsBus.ts:29-45` | `subscribeLowPoints` / `notifyLowPoints` 全局事件总线 |
| `apps/web/src/components/LowPointsDialog.tsx` | 已实现：可显示 `required` 缺口 + 充值 CTA |
| `apps/web/src/App.tsx:220-225` | `<App>` 挂载 `subscribeLowPoints` → `<LowPointsDialog open>` |
| `apps/daemon/src/db.ts:1738-1764` `addPoints` | 通用加积分（事务 + 流水） |
| `apps/daemon/src/db.ts:1766-1793` `deductPoints` | 通用扣积分（事务 + 流水） |

#### 1.2.2 真实缺口（4 块）

| # | 缺口 | 文件 / 端点 | 影响 |
|---|------|------------|------|
| **G1** | **失败不退积分** | `apps/daemon/src/server.ts:8043-8082` (anthropic) + 全部 5 条 proxy 路由 | upstream 抛错 / SSE 中断 / fetch 异常 → 已扣的 `costPerCall` **永远不退**。C 端用户最常见的吐槽 |
| **G2** | **导出路径完全未扣费** | `pdf-export.ts` / `transcript-export.ts` / 任意 `export*` 端点 | 导出 HTML/PDF/PPTX/ZIP/Markdown **全部免费**，破坏"按次扣费"业务模型；ini `[features.media_generation] billing_model` 已明确"按次扣积分" |
| **G3** | **媒体生成未扣费** | `apps/daemon/src/media-tasks.ts`（图片/视频/音频） | 与 G2 同因；ini `[features.media_generation] g4_credit` / `r4` 显式要求 |
| **G4** | **无 refund 端点** | `apps/daemon/src/auth-routes.ts`（只有 `/deduct`） | 即便想退，前端/上游处理路径也无 REST 入口；ini 暂无此端点 |
| **G5** | **`consumePointsForCall` 静默吞错** | `apps/daemon/src/server.ts:7982-7987` | `deductPoints` 返回 false（并发场景）仅 `console.warn`，SSE 仍流下去；用户以为扣了其实没扣 |

### 1.3 关键决定（不再次问用户）

| 决定 | 选择 | 理由 |
|------|------|------|
| 是否做退款 | **是** | G1 是用户最痛的点；不做本任务毫无意义 |
| 退款触发位置 | **daemon 端在 proxy 路由 catch 块调**（不暴露 refund 端点给前端直接调用） | 前端可能误调 double-refund；daemon 自治最稳 |
| 是否新增 `POST /api/points/refund` | **新增，但仅 daemon 内部用**（auth + 来源校验 IP/secret） | G4 缺口；管理员手动补偿场景也要用 |
| 导出扣费单价 | **复用现有 `cfg.costPerCall`（AI 配置里的）**，不新增 | 当前 AI costPerCall = 1 积分；按 ini `[home_spec.copy.g2_pricing]` 设计，导出与生成同价 |
| 媒体扣费单价 | **复用 `cfg.costPerCall` 同一字段**（先按文本单价，未来可拆 `costPerMediaCall`） | 当前业务模型下"按量付费"对 C 端最直观；不增加配置面 |
| 失败退积分的判定边界 | `deductPoints` → 上游 fetch 抛错 / 上游返回非 2xx / SSE 流中断 → `refundPoints(reason='upstream_error')` | 不区分可重试与不可重试；统一退 |
| 成功后是否退 | **不退** | 流到 `message_stop` 或 `end` 事件 = 成功 |
| 是否改 DB schema | **不** | `point_transactions` 表已含 `kind`（credit/debit/recharge/consume）+ `description` + `metadata_json`；新增 `refund` 作为 kind 即可 |
| 是否改前端 LowPointsDialog | **不动**（已够用） | G1/G2/G3 都是后端缺口；前端只需在 catch 402 时正常走 `isLowPointsError` 即可 |

### 1.4 用户决策记录（继承自之前沟通）

| 问题 | 答案 |
|------|------|
| 范围 | 1 个工作日内闭环 |
| 主线 | r_p0_02 |
| 数据模型改动 | 不允许新增表，仅复用 `point_transactions` + 新增 `kind='refund'` 枚举值 |
| 视觉风格 | 沿用现有 LowPointsDialog（不动） |

---

## 2. 目标与非目标

### 2.1 DoD（功能性）

1. **G1 失败退款**：5 条 proxy 路由（anthropic/openai/azure/google/ollama）的 fetch 抛错 + upstream 非 2xx + SSE 流中断三个失败路径 → 自动调 `refundPoints(reason)`，流水 `kind='refund'`。
2. **G2 导出扣费**：所有 `apps/daemon/src/*-export.ts` 触发的导出端点（PDF / PPTX / ZIP / Markdown / transcript）在执行导出前调 `deductPoints(costPerCall)`；余额不足 → 402 拦截（与 proxy 同语义）。
3. **G3 媒体扣费**：`apps/daemon/src/media-tasks.ts` 的 image / video / audio 生成端点在创建 task 时扣 `costPerCall`；余额不足 → 402。
4. **G4 refund 端点**：新增 `POST /api/points/refund`，入参 `{ amount, description, metadata }`，鉴权要求 `auth.userId`，行为 = `addPoints(db, userId, +amount, ...)`，流水 `kind='refund'`，amount 为正数。
5. **G5 静默吞错**：proxy 路由 `consumePointsForCall` 在 `deductPoints` 返回 false 时**也走退款路径**（哪怕是并发边界），并在 SSE `error` 事件中发 `INSUFFICIENT_POINTS` 错误；不允许 console.warn 后继续流。
6. 新增 1 个 `points-refund.test.ts` 覆盖 5 个 case：成功扣+成功流=不退 / 扣了+upstream 抛错=退 / 扣了+upstream 非 2xx=退 / 扣了+SSE 中断=退 / 并发 dedup 返回 false= SSE error。
7. 新增 1 个 `points-export-billing.test.ts` 覆盖 3 个 case：导出 PDF 扣 / 余额不足返 402 / 导出 Markdown 扣。
8. 新增 1 个 `points-media-billing.test.ts` 覆盖 2 个 case：image 生成扣 / video 生成扣。
9. 现有 `replay-recharge.test.ts` / `points-packages*.test.ts` **保持全绿**。
10. `pnpm --filter @taolong/daemon typecheck` 通过；`pnpm --filter @taolong/web typecheck` 通过；`pnpm guard` 通过。
11. **不引入**新 npm 依赖。

### 2.2 非目标

1. 不重写 LowPointsDialog（已够用）。
2. 不引入新的"预扣→确认→结算"二阶段模型（保留 daemon 内部同步扣减语义）。
3. 不为"导出 / 媒体"引入独立的 costPerCall 字段；复用 AI 配置。
4. 不做退款的人工审核 / 风控（本期假设 refund 是 daemon 自治，不暴露给前端调用）。
5. 不动 SSE 事件 schema（`event: error` 沿用现有 `code/message/details`）。
6. 不修改 `apps/web/src/state/points.tsx` 的轮询逻辑（30s 一次已够用）。

---

## 3. 设计

### 3.1 DB 改动（仅 1 处枚举扩值）

`apps/daemon/src/db.ts`：

- `point_transactions.kind` 当前枚举：`credit` / `debit` / `recharge` / `consume`（参考 `db.ts:1755, 1783, 1817` 间接命名）
- 新增 `'refund'` 作为正向加积分的流水 kind
- `addPoints` 的 `amount >= 0 ? 'credit' : 'debit'` 不动；新增**专用函数** `refundPoints(db, userId, amount, description, metadata)`：
  - `amount` 必须为正数，否则抛 `Error('refund amount must be positive')`
  - 写 `UPDATE users SET points_balance += ?` + `INSERT INTO point_transactions kind='refund' amount=+N balance_after=新余额`
  - description = `'Refund: <reason>'`，metadata 携带 `{ reason: 'upstream_error' | 'concurrent_dedup' | 'manual_admin' | ..., refTxId: '<原扣减流水 id>' }`
- 新增 `listPointTransactions` 已有查询不动；前端 `PointTransaction` 类型在 `packages/contracts` 加 `'refund'` 到 `kind` 联合（仅扩枚举，不改结构）

### 3.2 contract 改动

`packages/contracts/src/points.ts`（或等价文件）：

```ts
export type PointTransactionKind =
  | 'credit'
  | 'debit'
  | 'recharge'
  | 'consume'
  | 'refund';  // ← 新增

export type RefundReason =
  | 'upstream_error'
  | 'upstream_non_2xx'
  | 'sse_stream_aborted'
  | 'concurrent_dedup'
  | 'manual_admin';

export interface RefundRequest {
  amount: number;        // 正数
  reason: RefundReason;
  description?: string;
  metadata?: Record<string, unknown>;
  refTxId?: string;      // 原扣减流水 id，可选
}

export interface RefundResponse {
  refunded: number;
  balance: number;
  txId: string;
}
```

`packages/contracts/src/index.ts` 导出新类型。

### 3.3 daemon 改动

#### 3.3.1 新增 `refundPoints(db, userId, amount, reason, metadata)`（在 `apps/daemon/src/db.ts`）

```ts
export function refundPoints(
  db: SqliteDb,
  userId: string,
  amount: number,
  reason: string,
  metadata?: Record<string, unknown>,
): { txId: string; balance: number } {
  if (amount <= 0) throw new Error('refund amount must be positive');
  const tx = db.transaction(() => {
    const user = getUserById(db, userId);
    if (!user) throw new Error('user not found');
    const newBalance = user.pointsBalance + amount;
    const now = Date.now();
    db.prepare(`UPDATE users SET points_balance = ?, updated_at = ? WHERE id = ?`)
      .run(newBalance, now, userId);
    const txId = `rfx_${randomUUID().slice(0, 8)}`;
    db.prepare(
      `INSERT INTO point_transactions
       (id, user_id, kind, amount, balance_after, description, metadata_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      txId, userId, 'refund', amount, newBalance,
      `Refund: ${reason}`,
      metadata ? JSON.stringify({ reason, ...metadata }) : JSON.stringify({ reason }),
      now,
    );
    return { txId, balance: newBalance };
  });
  return tx();
}
```

#### 3.3.2 改造 `consumePointsForCall`（在 `apps/daemon/src/server.ts`）

当前：
```ts
function consumePointsForCall(userId, cost, description) {
  const ok = deductPoints(db, userId, cost, description);
  if (!ok) console.warn(...);
}
```

改成返回 `txId` + 失败时**直接走 SSE error**，不调用方继续：

```ts
type ConsumeResult =
  | { ok: true; txId: string }
  | { ok: false };

function consumePointsForCall(userId, cost, description): ConsumeResult {
  const result = consumePointsTracked(db, userId, cost, description);
  return result.ok ? { ok: true, txId: result.txId } : { ok: false };
}
```

`consumePointsTracked` 是 `deductPoints` 的改造版（也写在 `db.ts`），返回 `{ ok, txId }`。这一步避免对 `deductPoints` 的下游破坏性改动（auth-routes.ts:317 还在用旧返回 boolean）。

#### 3.3.3 5 条 proxy 路由的退款钩子（`apps/daemon/src/server.ts:7990, 8084, 8178, 8289, 8387`）

每条路由改为：

```ts
app.post('/api/proxy/anthropic/stream', async (req, res) => {
  const resolved = resolveProxyAuthAndConfig(req, res);
  if (!resolved.ok) return;
  const { userId, costPerCall } = resolved;
  const consumed = consumePointsForCall(userId, costPerCall, 'AI design (anthropic)');
  if (!consumed.ok) {
    // 并发边界：SSE 直接 error，不让客户端继续
    const sse = createSseResponse(res);
    sendProxyError(sse, '积分不足，请充值后再试', { code: 'INSUFFICIENT_POINTS' });
    sse.end();
    return;
  }
  // ... 现有 fetch + stream 逻辑 ...

  const refundOnError = (reason: string, details?: unknown) => {
    try {
      refundPoints(db, userId, costPerCall, reason, { refTxId: consumed.txId });
    } catch (err) {
      console.error(`[proxy:anthropic] refund failed: ${(err as Error).message}`);
    }
    sendProxyError(sse, 'AI 调用失败，已退还积分', { code: 'UPSTREAM_ERROR', details });
  };

  try {
    const response = await fetch(...);
    if (!response.ok) {
      // 退款 + SSE error
      refundOnError('upstream_non_2xx', await response.text());
      return sse.end();
    }
    // ... stream 现有逻辑 ...
    // catch 块也 refund
  } catch (err) {
    refundOnError('upstream_error', err.message);
  }
});
```

具体三个失败点（fetch 抛错 / 非 2xx / 流中断）都要走 `refundOnError`。**注意** SSE 流正常结束（`message_stop` / `end`）= 不退。

#### 3.3.4 导出端点扣费（`apps/daemon/src/pdf-export.ts` / `transcript-export.ts` / 其他 `export*` 端点）

策略：**不直接改每个 export 端点的实现**，而是在 `server.ts` 注册 export 路由时包一层 middleware `requirePositiveBalance(cost)`。这样：

- 新增 `requirePointsForExport(cost)` 中间件，挂在 `/api/exports/*` / `/api/projects/:id/export/*` / `/api/artifacts/:id/export/*`（待 `server.ts` grep 全部 export 路由）
- middleware 流程：取 auth context → `getUserById` → 若 `pointsBalance < cost` → 402 INSUFFICIENT_POINTS → 否则 `deductPoints(cost, 'Export: PDF')`，记录 txId，存 `req.odExportTxId`
- 新增配套 `/api/exports/:id/refund-on-error` 端点：导出失败时调用方触发退款（兜底用，因为 middleware 不知道下游是否成功）

但是**首选方案是更简单**：直接在每条 export 路由前面加 `if (balance < cost) return 402; deductPoints(...)`，不引入新中间件（避免副作用）。导出本身是同步操作（不是流式），失败退款的场景少（PDF/PPTX 生成失败主要是输入问题，不是网络），可以接受"扣了不退"的语义——除非用户取消（前端可调 `POST /api/points/refund`）。

**最终决定**：导出端点只做前置扣费（402 拦截），不做自动退款。前端拿到"生成失败"时，可选调 refund 端点（手动）。这与 G2/G3 一致。

#### 3.3.5 媒体生成扣费（`apps/daemon/src/media-tasks.ts`）

同上策略：创建 task 前 402 拦截 + 扣费。失败时 task status=failed，前端可选调 refund。

#### 3.3.6 新增 `POST /api/points/refund`（在 `apps/daemon/src/auth-routes.ts`）

```ts
router.post('/refund', (req, res) => {
  const user = getAuthContext(req);
  if (!user) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }
  try {
    const { amount, reason, description, metadata } = req.body as {
      amount?: number;
      reason?: string;
      description?: string;
      metadata?: Record<string, unknown>;
    };
    if (!amount || amount <= 0) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'amount must be positive' } });
      return;
    }
    const result = refundPoints(db, user.userId, amount,
      reason ?? 'manual_admin',
      { ...metadata, callerDescription: description });
    res.json({ refunded: amount, balance: result.balance, txId: result.txId });
  } catch (err) {
    console.error('[points/refund]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Refund failed' } });
  }
});
```

### 3.4 前端改动（最小）

`apps/web/src/api/auth.ts`（或类似）：
- 新增 `refundPoints(amount, reason, description?)` 客户端 wrapper
- 当前不主动调用（daemon 内部自动退）；仅为后续"导出/媒体失败手动退"留入口

`apps/web/src/components/LowPointsDialog.tsx`：**不动**。

### 3.5 测试矩阵

| 文件 | case 数 | 覆盖 |
|------|---------|------|
| `apps/daemon/tests/points-refund.test.ts` | 5 | 见 §2.1.6 |
| `apps/daemon/tests/points-export-billing.test.ts` | 3 | 见 §2.1.7 |
| `apps/daemon/tests/points-media-billing.test.ts` | 2 | 见 §2.1.8 |

合计新增 **10 个 case**。已通过的 `replay-recharge.test.ts` / `points-packages*.test.ts` / `runs.test.ts` 不能 regress。

### 3.6 风险与回滚

| 风险 | 缓解 |
|------|------|
| 退款路径引入新 bug → 用户凭空多积分 | `refundPoints` 必须有事务 + txId 关联；测试覆盖 refund 反向 case（amount=0 必须抛） |
| 导出扣费误伤老用户（已习惯免费导出） | 本期上线前由运营在公告告知；不在本期做"老用户首次免费"逻辑 |
| 媒体扣费被高频刷 → 用户没钱仍刷 | 402 在创建 task 前就拦，不会创建 task；与 proxy 同语义 |
| 并发扣费（同一用户两个 tab 同时按"生成"） | `deductPoints` 走 SQLite 事务 + `pointsBalance < amount` 行内检查；理论上安全；测试覆盖 |

回滚策略：所有改动可分两批上线：
- **批 1**（低风险）：新增 `refundPoints` + `POST /api/points/refund` + 5 条 proxy 自动退款
- **批 2**（中等风险）：导出 + 媒体扣费

如需紧急回滚批 2，注释掉 `consumePointsForCall` 在 export/media 路由的调用即可。

---

## 4. 验收清单（参考即可，最终以 plan §验证 为准）

- [ ] G1：5 条 proxy 路由失败路径都自动退款（5/5 路径）
- [ ] G2：export PDF/PPTX/ZIP/Markdown 全部走 402 + 扣费
- [ ] G3：image/video/audio 创建 task 前 402 + 扣费
- [ ] G4：`POST /api/points/refund` 可用，amount 必须正数
- [ ] G5：dedup false 时 SSE 立即 error，不静默
- [ ] 流水表能看到 `kind='refund'` 行 + `metadata_json` 含 `refTxId`
- [ ] `pnpm --filter @taolong/daemon test` 全绿
- [ ] `pnpm --filter @taolong/web test` 全绿
- [ ] `pnpm --filter @taolong/contracts typecheck` 通过
- [ ] `pnpm guard` 通过

---

## 5. 不在本 spec

- `r_p0_08` 实时生成进度可视化（剩余秒数 + 扣费提示）—— 下一刀
- `r_p0_10` 评论改稿 + 版本回退 —— 下一刀
- `r_p0_12` 一键分享链接 —— 下一刀
- 退款的人工审核 / 风控 —— P2
- 退款的用户自助入口（前端按钮）—— 后续视反馈再加
