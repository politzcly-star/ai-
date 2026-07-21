import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  closeDatabase,
  getAppConfig,
  getPointPackage,
  getRechargeOrderById,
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

  it('seeds enabled packages', () => {
    const pkgs = listEnabledPointPackages(openDatabase('/tmp/x', { dataDir }));
    expect(pkgs.map((p) => p.id)).toEqual([
      'pkg_100points',
      'pkg_500points',
      'pkg_1000points',
    ]);
  });

  it('writes app_config points_per_cny=10', () => {
    expect(getAppConfig(openDatabase('/tmp/x', { dataDir }), 'points_per_cny')).toBe('10');
  });

  it('looks up a single package', () => {
    const p = getPointPackage(openDatabase('/tmp/x', { dataDir }), 'pkg_1000points');
    expect(p?.points).toBe(10000);
    expect(p?.price_cny).toBe(100000);
    expect(p?.bonus_points).toBe(0);
  });
});

function seedLegacyOrder(db: ReturnType<typeof openDatabase>, orderId: string, userId: string, amount: number) {
  db.prepare(
    `INSERT INTO users (id, email, password_hash, points_balance, created_at, updated_at)
     VALUES (?, ?, ?, 0, ?, ?)`,
  ).run(userId, `${userId}@x.test`, 'h', Date.now(), Date.now());
  db.prepare(
    `INSERT INTO recharge_orders (id, user_id, amount, payment_method, status, created_at, updated_at)
     VALUES (?, ?, ?, 'alipay', 'pending', ?, ?)`,
  ).run(orderId, userId, amount, Date.now(), Date.now());
}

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
