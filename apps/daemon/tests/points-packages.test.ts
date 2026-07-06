import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  closeDatabase,
  createRechargeOrder,
  createUser,
  getRechargeOrderById,
  listEnabledPointPackages,
  markOrderAndCreditPoints,
  openDatabase,
} from '../src/db.js';

function seedUserByEmail(db: ReturnType<typeof openDatabase>, userId: string) {
  createUser(db, { email: `${userId}@x.test`, passwordHash: 'h', displayName: userId });
}

function seedUser(db: ReturnType<typeof openDatabase>, userId: string) {
  db.prepare(
    `INSERT INTO users (id, email, password_hash, points_balance, created_at, updated_at)
     VALUES (?, ?, ?, 0, ?, ?)`,
  ).run(userId, `${userId}@x.test`, 'h', Date.now(), Date.now());
}

describe('createRechargeOrder with packageId', () => {
  let dataDir: string;
  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-orderpkg-'));
    openDatabase('/tmp/nonexistent-repo', { dataDir });
  });
  afterEach(() => { closeDatabase(); });

  it('records points/bonus/price/exchange_rate/currency on order', () => {
    const db = openDatabase('/tmp/x', { dataDir });
    seedUser(db, 'u1');
    const r = createRechargeOrder(db, 'u1', 'pkg_100points', 'alipay');
    expect(r.points).toBe(100);
    expect(r.bonusPoints).toBe(0);
    expect(r.priceCny).toBe(1000);
    const order = getRechargeOrderById(db, r.orderId) as
      | { points: number; bonus_points: number; price_cny: number; exchange_rate: number; currency: string }
      | undefined;
    expect(order?.points).toBe(100);
    expect(order?.bonus_points).toBe(0);
    expect(order?.price_cny).toBe(1000);
    expect(order?.exchange_rate).toBe(10);
    expect(order?.currency).toBe('CNY');
  });

  it('throws on unknown packageId', () => {
    const db = openDatabase('/tmp/x', { dataDir });
    seedUser(db, 'u2');
    expect(() => createRechargeOrder(db, 'u2', 'pkg_does_not_exist', 'alipay'))
      .toThrow(/package not found|disabled/i);
  });

  it('throws on disabled package', () => {
    const db = openDatabase('/tmp/x', { dataDir });
    seedUser(db, 'u3');
    db.prepare(`UPDATE point_packages SET enabled = 0 WHERE id = 'pkg_500points'`).run();
    expect(() => createRechargeOrder(db, 'u3', 'pkg_500points', 'alipay'))
      .toThrow(/package not found|disabled/i);
  });
});

describe('markOrderAndCreditPoints', () => {
  let dataDir: string;
  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-credit-'));
    openDatabase('/tmp/nonexistent-repo', { dataDir });
  });
  afterEach(() => { closeDatabase(); });

  it('credits points+bonus from order, writes alipay_trade_no', () => {
    const db = openDatabase('/tmp/x', { dataDir });
    seedUserByEmail(db, 'u1');
    const { orderId } = createRechargeOrder(db, 'u1', 'pkg_500points', 'alipay');
    markOrderAndCreditPoints(db, orderId, 'alipay_trade_001');
    const u = db.prepare(`SELECT points_balance FROM users WHERE email=?`).get('u1@x.test') as { points_balance: number };
    expect(u.points_balance).toBe(500);
    const o = db.prepare(`SELECT status, alipay_trade_no FROM recharge_orders WHERE id=?`).get(orderId) as { status: string; alipay_trade_no: string };
    expect(o.status).toBe('paid');
    expect(o.alipay_trade_no).toBe('alipay_trade_001');
  });

  it('idempotent on second call', () => {
    const db = openDatabase('/tmp/x', { dataDir });
    seedUserByEmail(db, 'u2');
    const { orderId } = createRechargeOrder(db, 'u2', 'pkg_100points', 'alipay');
    markOrderAndCreditPoints(db, orderId, 't1');
    markOrderAndCreditPoints(db, orderId, 't2');
    const u = db.prepare(`SELECT points_balance FROM users WHERE email=?`).get('u2@x.test') as { points_balance: number };
    expect(u.points_balance).toBe(100);
  });

  it('also writes a point_transactions row with kind=recharge', () => {
    const db = openDatabase('/tmp/x', { dataDir });
    seedUserByEmail(db, 'u3');
    const { orderId } = createRechargeOrder(db, 'u3', 'pkg_1000points', 'alipay');
    markOrderAndCreditPoints(db, orderId, 'tx1');
    const tx = db.prepare(
      `SELECT kind, amount, balance_after FROM point_transactions WHERE user_id=(SELECT id FROM users WHERE email='u3@x.test')`,
    ).get() as { kind: string; amount: number; balance_after: number };
    expect(tx.kind).toBe('recharge');
    expect(tx.amount).toBe(1000);
    expect(tx.balance_after).toBe(1000);
  });

  it('getRechargeOrderById returns points/bonus_points/alipay_trade_no after crediting', () => {
    const db = openDatabase('/tmp/x', { dataDir });
    seedUserByEmail(db, 'gx1');
    const { orderId } = createRechargeOrder(db, 'gx1', 'pkg_500points', 'alipay');
    markOrderAndCreditPoints(db, orderId, 'alipay_zzz');
    const row = getRechargeOrderById(db, orderId) as
      | { points: number; bonus_points: number; alipay_trade_no: string; status: string }
      | undefined;
    expect(row?.points).toBe(500);
    expect(row?.bonus_points).toBe(0);
    expect(row?.alipay_trade_no).toBe('alipay_zzz');
    expect(row?.status).toBe('paid');
  });
});

describe('recharge notify writes alipay_trade_no and credits', () => {
  let dataDir: string;
  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-notify-'));
    openDatabase('/tmp/nonexistent-repo', { dataDir });
  });
  afterEach(() => { closeDatabase(); });

  it('credits points and stores alipay_trade_no when called directly', () => {
    const db = openDatabase('/tmp/x', { dataDir });
    seedUserByEmail(db, 'n1');
    const { orderId } = createRechargeOrder(db, 'u_n1_does_not_matter', 'pkg_500points', 'alipay');
    // override user_id to match the seeded user
    db.prepare(`UPDATE recharge_orders SET user_id=(SELECT id FROM users WHERE email='n1@x.test') WHERE id=?`).run(orderId);
    markOrderAndCreditPoints(db, orderId, 'alipay_9999');
    const u = db.prepare(`SELECT points_balance FROM users WHERE email=?`).get('n1@x.test') as { points_balance: number };
    expect(u.points_balance).toBe(500);
    const o = db.prepare(`SELECT status, alipay_trade_no FROM recharge_orders WHERE id=?`).get(orderId) as { status: string; alipay_trade_no: string };
    expect(o.alipay_trade_no).toBe('alipay_9999');
    expect(o.status).toBe('paid');
  });
});
