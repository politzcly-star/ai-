import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  closeDatabase,
  createRechargeOrder,
  createUser,
  markOrderAndCreditPoints,
  openDatabase,
} from '../src/db.js';
import { replayRecharge } from '../scripts/replay-recharge.js';

describe('replay-recharge', () => {
  let dataDir: string;
  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-replay-'));
    openDatabase('/tmp/nonexistent-repo', { dataDir });
  });
  afterEach(() => { closeDatabase(); });

  function seedUserPaidOrder(userId: string, amountCny: number): string {
    const db = openDatabase('/tmp/x', { dataDir });
    createUser(db, { id: userId, email: `${userId}@x.test`, passwordHash: 'h', displayName: userId });
    db.prepare(`UPDATE app_config SET value='100' WHERE key='points_per_cny'`).run();
    const orderId = `order_legacy_${userId}`;
    const now = Date.now();
    db.prepare(`
      INSERT INTO recharge_orders
        (id, user_id, amount, payment_method, status, paid_at, created_at, updated_at,
         points, bonus_points, price_cny, exchange_rate, currency)
      VALUES (?, ?, ?, 'alipay', 'paid', ?, ?, ?, 0, 0, ?, 1, 'CNY')
    `).run(orderId, userId, amountCny, now, now, now, Math.round(amountCny * 100));
    return orderId;
  }

  it('credits extra (rate-1)*amount to a paid order', () => {
    const orderId = seedUserPaidOrder('u1', 100);
    const result = replayRecharge({ dataDir, dryRun: false });
    expect(result.ordersProcessed).toBe(1);
    expect(result.totalCredit).toBe(9900);
    const db = openDatabase('/tmp/x', { dataDir });
    const u = db.prepare(`SELECT points_balance FROM users WHERE email='u1@x.test'`).get() as { points_balance: number };
    expect(u.points_balance).toBe(9900);
    const o = db.prepare(`SELECT replayed_at, replay_notes FROM recharge_orders WHERE id=?`).get(orderId) as { replayed_at: number; replay_notes: string };
    expect(o.replayed_at).toBeGreaterThan(0);
    expect(o.replay_notes).toMatch(/99/);
  });

  it('writes a notification_queue row', () => {
    seedUserPaidOrder('u2', 100);
    replayRecharge({ dataDir, dryRun: false });
    const db = openDatabase('/tmp/x', { dataDir });
    const n = db.prepare(`SELECT title, body FROM notification_queue WHERE user_id=(SELECT id FROM users WHERE email='u2@x.test')`).get() as { title: string; body: string };
    expect(n.title).toBe('积分汇率修复说明');
    expect(n.body).toMatch(/1 元 = 100 积分/);
    expect(n.body).toMatch(/补发 9900 积分/);
  });

  it('idempotent on second run', () => {
    seedUserPaidOrder('u3', 100);
    replayRecharge({ dataDir, dryRun: false });
    replayRecharge({ dataDir, dryRun: false });
    const db = openDatabase('/tmp/x', { dataDir });
    const tx = db.prepare(
      `SELECT COUNT(*) as c FROM point_transactions
       WHERE user_id=(SELECT id FROM users WHERE email='u3@x.test')
       AND description='汇率修正补发'`,
    ).get() as { c: number };
    expect(tx.c).toBe(1);
    const n = db.prepare(`SELECT COUNT(*) as c FROM notification_queue`).get() as { c: number };
    expect(n.c).toBe(1);
  });

  it('dry-run does not write', () => {
    seedUserPaidOrder('u4', 100);
    const r = replayRecharge({ dataDir, dryRun: true });
    expect(r.totalCredit).toBe(9900);
    const db = openDatabase('/tmp/x', { dataDir });
    const o = db.prepare(`SELECT replayed_at FROM recharge_orders WHERE user_id=(SELECT id FROM users WHERE email='u4@x.test')`).get() as { replayed_at: number | null };
    expect(o.replayed_at).toBeNull();
  });

  it('no-op when no pending paid orders', () => {
    const r = replayRecharge({ dataDir, dryRun: false });
    expect(r.ordersProcessed).toBe(0);
    expect(r.totalCredit).toBe(0);
  });

  it('does NOT touch unpaid orders', () => {
    const db = openDatabase('/tmp/x', { dataDir });
    createUser(db, { id: 'u5', email: 'u5@x.test', passwordHash: 'h', displayName: 'U5' });
    createRechargeOrder(db, 'u5', 'pkg_100points', 'alipay'); // status=pending
    const r = replayRecharge({ dataDir, dryRun: false });
    expect(r.ordersProcessed).toBe(0);
  });

  it('marks replayed_at and writes audit note', () => {
    const orderId = seedUserPaidOrder('u6', 50);
    replayRecharge({ dataDir, dryRun: false });
    const db = openDatabase('/tmp/x', { dataDir });
    const o = db.prepare(`SELECT replayed_at, replay_notes FROM recharge_orders WHERE id=?`).get(orderId) as { replayed_at: number; replay_notes: string };
    expect(o.replayed_at).toBeGreaterThan(0);
    expect(o.replay_notes).toContain('99');
  });
});
