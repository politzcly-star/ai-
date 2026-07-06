# Plan · r_p0_02 积分预扣 + 退还 + 导出扣费 + 媒体扣费（实施）

- **Spec**: `docs/superpowers/specs/2026-06-19-r-p0-02-points-reservation.md`
- **Date**: 2026-06-19
- **Lane**: code/tests + **contract 评审**（新增 `RefundRequest/Response/RefundReason/PointTransactionKind` 扩 `'refund'`）
- **DoD 继承自 spec §2.1**

---

## 总览

8 个 task。T0-T2 是 contract + db.ts 基础设施（独立 commit），T3-T4 是 proxy 失败退款（独立 commit），T5-T6 是导出 / 媒体扣费（独立 commit），T7 是 refund 端点 + 前端 wrapper，T8 是验证 + ini 收尾。

```
T0  packages/contracts 扩 PointTransactionKind + 新增 RefundRequest/Response   (30 min)
   ↓
T1  apps/daemon/src/db.ts 新增 refundPoints + consumePointsTracked              (45 min)
   ↓
T2  apps/daemon/src/auth-routes.ts 新增 POST /api/points/refund                 (20 min)
   ↓
T3  apps/daemon/src/server.ts 改造 5 条 proxy 路由失败退款 + dedup SSE error     (90 min)
   ↓
T4  apps/daemon/tests/points-refund.test.ts（5 case）                            (45 min)
   ↓
T5  apps/daemon/src/server.ts 注册 export 路由时挂扣费 402 + media-tasks 扣费   (60 min)
   ↓
T6  apps/daemon/tests/points-export-billing.test.ts + points-media-billing.test.ts (60 min)
   ↓
T7  apps/web/src/api/auth.ts 新增 refundPoints() wrapper                        (15 min)
   ↓
T8  全栈验证 + ini 收尾                                                          (30 min)
```

实际工作量估算：≤ 7 小时。

---

## 启动条件

- [ ] `pnpm install` 已跑过（`AGENTS.md` 强制项）
- [ ] spec 已落 `docs/superpowers/specs/2026-06-19-r-p0-02-points-reservation.md`
- [ ] ini 中 `r_p0_02` 状态 = `in_progress`（已完成）
- [ ] 基线测试：`tests/points-*` / `tests/replay-recharge.test.ts` 全绿（T1-T7 改完保持）
- [ ] 基线 typecheck：`pnpm --filter @taolong/daemon typecheck` + `pnpm --filter @taolong/web typecheck` 通过
- [ ] 验收方式：跑受影响的所有 tests/* 文件；改完跑 `pnpm guard` + `pnpm --filter <pkg> typecheck`
- [ ] 工作分支：`feat/r-p0-02-points-reservation`（环境无 git，T0 之前不开始 T1）

**禁止触碰**：`package.json` / `pnpm-lock.yaml` / `*.od/**` / `.env*`

---

## T0 · packages/contracts 扩 PointTransactionKind + 新增 RefundRequest/Response

### T0.1 目的

`packages/contracts` 是前后端共享类型。新增 `kind='refund'` 必须先在 contracts 里扩，否则 daemon / web 都会 TS2322。

### T0.2 改动

**文件 1**：`packages/contracts/src/points.ts`

找到现有的 `PointTransaction` 类型定义（应当含 `kind: 'credit' | 'debit' | ...`），扩 union：

```ts
export type PointTransactionKind =
  | 'credit'
  | 'debit'
  | 'recharge'
  | 'consume'
  | 'refund';  // ← 新增
```

**文件 2**：`packages/contracts/src/points.ts`

新增文件末尾：

```ts
export type RefundReason =
  | 'upstream_error'
  | 'upstream_non_2xx'
  | 'sse_stream_aborted'
  | 'concurrent_dedup'
  | 'manual_admin';

export interface RefundRequest {
  amount: number;
  reason: RefundReason;
  description?: string;
  metadata?: Record<string, unknown>;
  refTxId?: string;
}

export interface RefundResponse {
  refunded: number;
  balance: number;
  txId: string;
}
```

**文件 3**：`packages/contracts/src/index.ts`

确保新类型 re-exported（参考现有 `PointTransaction` 的导出方式）。

### T0.3 验证

```bash
pnpm --filter @taolong/contracts typecheck
```

预期：0 错。如果发现 `PointTransactionKind` 不在 contracts 而在 web 或 daemon 直接定义，则改动点要改。

---

## T1 · apps/daemon/src/db.ts 新增 refundPoints + consumePointsTracked

### T1.1 目的

DB 层是 daemon 唯一可信源。`refundPoints` 是正向加积分的新入口；`consumePointsTracked` 是 `deductPoints` 的 txId 返回版（不破坏旧 API）。

### T1.2 改动

**文件 1**：`apps/daemon/src/db.ts`

在 `deductPoints`（行 1766-1793）下方新增：

```ts
export function consumePointsTracked(
  db: SqliteDb,
  userId: string,
  amount: number,
  description: string,
  metadata?: Record<string, unknown>,
): { ok: true; txId: string } | { ok: false } {
  if (amount <= 0) throw new Error('consume amount must be positive');
  const tx = db.transaction(() => {
    const user = getUserById(db, userId);
    if (!user) throw new Error('user not found');
    if (user.pointsBalance < amount) return { ok: false as const };
    const newBalance = user.pointsBalance - amount;
    const now = Date.now();
    db.prepare(
      `UPDATE users SET points_balance = ?, updated_at = ? WHERE id = ?`,
    ).run(newBalance, now, userId);
    const txId = `ptx_${randomUUID().slice(0, 8)}`;
    db.prepare(
      `INSERT INTO point_transactions
       (id, user_id, kind, amount, balance_after, description, metadata_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      txId, userId, 'consume', -amount, newBalance,
      description,
      metadata ? JSON.stringify(metadata) : null,
      now,
    );
    return { ok: true as const, txId };
  });
  return tx();
}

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
    db.prepare(
      `UPDATE users SET points_balance = ?, updated_at = ? WHERE id = ?`,
    ).run(newBalance, now, userId);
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

### T1.3 验证

```bash
pnpm --filter @taolong/daemon typecheck
```

预期：0 错。`deductPoints` 旧 API 不破坏（仍被 `auth-routes.ts:317` 使用）。

---

## T2 · apps/daemon/src/auth-routes.ts 新增 POST /api/points/refund

### T2.1 目的

补 G4 缺口。前端后续可主动调（导出/媒体失败手动退）；daemon 内部不调此端点（daemon 内部直接调 `refundPoints` 函数即可）。

### T2.2 改动

**文件 1**：`apps/daemon/src/auth-routes.ts`

在 `import` 块加：

```ts
import { refundPoints, type RefundRequest, type RefundResponse } from '@taolong/contracts';
```

（具体 import 路径以 contracts 实际导出为准；如果 RefundResponse 类型在 contracts，则 import。）

`POST /api/points/deduct` 路由（行 301-328）下方新增 `POST /api/points/refund`：

```ts
// POST /api/points/refund — user-initiated refund (e.g. failed export)
router.post('/refund', (req: Request, res: Response) => {
  const user = getAuthContext(req);
  if (!user) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }
  try {
    const body = req.body as Partial<RefundRequest>;
    const amount = typeof body.amount === 'number' ? body.amount : 0;
    const reason = body.reason ?? 'manual_admin';
    if (amount <= 0) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'amount must be positive' } });
      return;
    }
    const result = refundPoints(db, user.userId, amount, reason, {
      refTxId: body.refTxId,
      callerDescription: body.description,
      callerMetadata: body.metadata,
    });
    const resp: RefundResponse = {
      refunded: amount,
      balance: result.balance,
      txId: result.txId,
    };
    res.json(resp);
  } catch (err) {
    console.error('[points/refund]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Refund failed' } });
  }
});
```

注意：实际 `refundPoints` 是 db.ts 的导出，**不是** contracts 的。所以这里：

```ts
import { refundPoints } from './db.js';
import type { RefundRequest, RefundResponse } from '@taolong/contracts';
```

### T2.3 验证

```bash
pnpm --filter @taolong/daemon typecheck
```

---

## T3 · apps/daemon/src/server.ts 改造 5 条 proxy 路由失败退款 + dedup SSE error

### T3.1 目的

G1 失败退款 + G5 静默吞错。两条合在一起改，因为都要重写 `consumePointsForCall` 语义。

### T3.2 改动

**文件 1**：`apps/daemon/src/server.ts`

行 156 附近 import 块加：

```ts
import { consumePointsTracked, refundPoints } from './db.js';
```

行 7979-7988 替换 `consumePointsForCall`：

```ts
type ConsumeResult =
  | { ok: true; txId: string }
  | { ok: false };

function consumePointsForCall(
  userId: string,
  cost: number,
  description: string,
): ConsumeResult {
  try {
    const result = consumePointsTracked(db, userId, cost, description);
    return result.ok ? { ok: true, txId: result.txId } : { ok: false };
  } catch (err) {
    console.error(`[proxy] consume error: ${(err as Error).message}`);
    return { ok: false };
  }
}
```

**新增辅助函数**（在 `consumePointsForCall` 下方）：

```ts
function refundIfConsumed(
  consumed: ConsumeResult,
  userId: string,
  cost: number,
  reason: string,
): void {
  if (!consumed.ok) return; // 没扣就不退
  try {
    refundPoints(db, userId, cost, reason, { refTxId: consumed.txId });
  } catch (err) {
    console.error(`[proxy] refund failed: ${(err as Error).message}`);
  }
}
```

**每条 proxy 路由改造**（5 条都要改，写一份示例；其余 4 条同结构）：

以 anthropic 为例（行 7990）：

```ts
app.post('/api/proxy/anthropic/stream', async (req, res) => {
  const resolved = resolveProxyAuthAndConfig(req, res);
  if (!resolved.ok) return;
  const { userId, costPerCall } = resolved;
  const consumed = consumePointsForCall(userId, costPerCall, 'AI design (anthropic)');
  if (!consumed.ok) {
    const sse = createSseResponse(res);
    sendProxyError(sse, '积分不足，请充值后再试', { code: 'INSUFFICIENT_POINTS' });
    sse.end();
    return;
  }
  // ... 现有 fetch + stream 逻辑 ...
  
  // 把 try/catch 块加 refund
  try {
    const response = await fetch(url, { /* ... */ });
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[proxy:anthropic] upstream error: ${response.status} ${redactAuthTokens(errorText)}`);
      refundIfConsumed(consumed, userId, costPerCall, 'upstream_non_2xx');
      sendProxyError(sse, `Upstream error: ${response.status}`, {
        code: proxyErrorCode(response.status),
        details: errorText,
        retryable: response.status === 429 || response.status >= 500,
      });
      return sse.end();
    }
    // ... stream 现有逻辑 ...
  } catch (err) {
    console.error(`[proxy:anthropic] internal error: ${err.message}`);
    refundIfConsumed(consumed, userId, costPerCall, 'upstream_error');
    sendProxyError(sse, err.message, { code: 'INTERNAL_ERROR' });
    sse.end();
  }
});
```

**SSE 流中断** 退款的实现细节：`streamUpstreamSse` 已有 callback 返回 true 停止；改成调用方在 callback 抛错时也 refund。但本期简化：流中断 = 上游 fetch 抛错的延伸，归到 `upstream_error` 即可；具体的"流到一半断网"靠 try/catch 包整个 fetch + stream 块。

### T3.3 验证

```bash
pnpm --filter @taolong/daemon typecheck
```

预期：0 错。

---

## T4 · apps/daemon/tests/points-refund.test.ts（5 case）

### T4.1 目的

T3 行为验证。

### T4.2 改动

**文件 1**：新建 `apps/daemon/tests/points-refund.test.ts`

参考 `tests/replay-recharge.test.ts` 的写法（用 `setup.ts` 的 test fixture）。

5 个 case：

1. **成功扣 + 成功流 = 不退** —— mock 上游返回 message_stop；断言 point_transactions 只有 consume 行，无 refund
2. **扣了 + upstream 抛错 = 退** —— mock 上游 fetch 抛异常；断言 refund 行存在，余额回到原值
3. **扣了 + upstream 非 2xx = 退** —— mock 上游返回 500；断言 refund 行 + 余额还原
4. **扣了 + SSE 流中断 = 退** —— mock 上游返回 200 但 stream 在中途断开；断言 refund
5. **并发 dedup 返回 false = SSE error** —— 预扣时 mock consumePointsTracked 返回 `{ ok: false }`；断言 SSE error 包 code='INSUFFICIENT_POINTS'，无 refund 行

每个 case 用一个 in-memory SQLite（参考 `setup.ts`）。

### T4.3 验证

```bash
pnpm --filter @taolong/daemon test points-refund
```

预期：5 case 全绿。

---

## T5 · apps/daemon/src/server.ts 注册 export 路由时挂扣费 402 + media-tasks 扣费

### T5.1 目的

G2 + G3 真实缺口：导出与媒体当前零扣费。

### T5.2 改动

**先 grep** `apps/daemon/src/server.ts` 的 export 路由（用 `grep -n "app.post\|app.get.*export" server.ts` 或 ripgrep），列出全部导出相关端点。预期包括：

- `/api/projects/:id/export` 或类似
- `/api/artifacts/:id/export` 
- `/api/exports/*`
- 任何 pdf/pptx/zip/markdown export

**策略**：每条 export 路由在 handler 开头加：

```ts
// 校验 auth + 余额
const user = getAuthContext(req);
if (!user) {
  res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
  return;
}
const profile = getProfile(user.userId, db);
if (!profile || profile.pointsBalance < cfg.costPerCall) {
  res.status(402).json({ error: { code: 'INSUFFICIENT_POINTS', message: '积分不足，请充值后再试' } });
  return;
}
consumePointsForCall(user.userId, cfg.costPerCall, 'Export: <format>');
```

**注意**：`cfg` 是 AI config；如果 export 路由上下文里没拿过，要新调一次 `getAiConfig(db)`。

**文件 2**：`apps/daemon/src/media-tasks.ts`

`createMediaTask` 函数（按当前实现 grep 找）开头加同样的余额检查 + consumePointsForCall。description 用 `'Media: <kind>'`。

### T5.3 验证

```bash
pnpm --filter @taolong/daemon typecheck
```

---

## T6 · 导出/媒体扣费测试

### T6.1 改动

**文件 1**：新建 `apps/daemon/tests/points-export-billing.test.ts`

3 个 case：

1. PDF 导出余额足 → consume 流水存在 + 导出文件返回
2. PDF 导出余额不足 → 402 INSUFFICIENT_POINTS + 无 consume 流水
3. Markdown 导出余额足 → consume 流水存在

**文件 2**：新建 `apps/daemon/tests/points-media-billing.test.ts`

2 个 case：

1. image 任务创建 → consume 流水 + task 创建成功
2. video 任务创建 → consume 流水 + task 创建成功

### T6.2 验证

```bash
pnpm --filter @taolong/daemon test points-export-billing
pnpm --filter @taolong/daemon test points-media-billing
```

---

## T7 · apps/web/src/api/auth.ts 新增 refundPoints() wrapper

### T7.1 目的

前端预留手动退款入口（本期不主动调，但留出 API 供后续"导出失败点退款"按钮用）。

### T7.2 改动

**文件 1**：`apps/web/src/api/auth.ts`（或等价文件；按现有 `getPointsBalance` / `deductPoints` wrapper 同模式）

新增：

```ts
import type { RefundRequest, RefundResponse } from '@taolong/contracts';

export async function refundPoints(
  amount: number,
  reason: RefundRequest['reason'],
  options?: { description?: string; refTxId?: string },
): Promise<RefundResponse> {
  const resp = await fetch('/api/points/refund', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({ amount, reason, ...options }),
  });
  if (!resp.ok) throw new Error(`refund failed: ${resp.status}`);
  return resp.json() as Promise<RefundResponse>;
}
```

**文件 2**：`apps/web/src/api/auth.ts`

检查现有 wrapper 是否需要添加 `authHeader()` helper 复用（如已有 auth wrapper 则直接复用；不引新文件）。

### T7.3 验证

```bash
pnpm --filter @taolong/web typecheck
```

---

## T8 · 全栈验证 + ini 收尾

### T8.1 全栈验证

```bash
pnpm --filter @taolong/daemon test
pnpm --filter @taolong/web test
pnpm --filter @taolong/contracts typecheck
pnpm --filter @taolong/daemon typecheck
pnpm --filter @taolong/web typecheck
pnpm guard
```

预期：

- daemon 测试：原有 108 文件 + 新增 3 文件全绿
- web 测试：原有 87 文件全绿（refundPoints wrapper 不主动调，无新测试需求；spec 也不要求）
- typecheck：全部 0 错
- guard：全绿

### T8.2 ini 收尾

**文件 1**：`开发需求.ini`

`r_p0_02` 行（行 940）改 status：

```ini
r_p0_02 = 积分不足统一拦截组件（生成/导出按 costPerCall 预扣）  owner_suggestion = 全栈  status = done  resolved_at = 2026-06-19  note = spec: docs/superpowers/specs/2026-06-19-r-p0-02-points-reservation.md；plan: docs/superpowers/plans/2026-06-19-r-p0-02-points-reservation.md；delivery: ...新增 refundPoints + 5 条 proxy 自动退款 + 导出/媒体扣费 402 + refund 端点 + 10 个新测试...
```

`[changelog]` 段顶部新增 2026-06-19 (晚上) 段落，记录：spec / plan / 闭环内容 / 留待下一轮。

**留待下一轮**：
- refund 的人工审核 / 风控
- 前端"导出失败点退款"按钮
- 媒体 costPerCall 与 AI costPerCall 拆字段

### T8.3 验收签字

报告 8 个 task 全绿后，请用户最终签字。

---

## 风险登记

| 风险 | 触发场景 | 缓解 |
|------|----------|------|
| 退款路径引入新 bug | T3 改 5 条 proxy 路由 | T4 5 个 case 覆盖；幂等靠 SQLite 事务 |
| 导出误伤老用户 | T5 一刀切扣费 | 运营公告；可分批上线（spec §3.6） |
| 媒体任务被刷 | T5 image/video/audio 高频 | 402 在创建前拦 |
| 并发扣费 race | 多 tab 同时按"生成" | T4 case 5 覆盖 dedup 边界 |

---

## 进度追踪

- [ ] T0 contracts 扩 union + 新增 RefundRequest/Response
- [ ] T1 db.ts 新增 refundPoints + consumePointsTracked
- [ ] T2 auth-routes.ts 新增 POST /api/points/refund
- [ ] T3 server.ts 5 条 proxy 路由退款 + dedup SSE error
- [ ] T4 points-refund.test.ts（5 case）
- [ ] T5 server.ts 导出扣费 + media-tasks 扣费
- [ ] T6 points-export-billing.test.ts + points-media-billing.test.ts
- [ ] T7 web/api/auth.ts refundPoints() wrapper
- [ ] T8 全栈验证 + ini 收尾 + 用户签字
