import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  closeDatabase,
  consumePointsTracked,
  createUser,
  openDatabase,
  refundPoints,
} from '../src/db.js';

describe('points-media-billing', () => {
  let dataDir: string;

  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-media-billing-'));
    openDatabase('/tmp/nonexistent-repo', { dataDir });
  });

  afterEach(() => { closeDatabase(); });

  function seedUserWithPoints(userId: string, initialBalance: number) {
    const db = openDatabase('/tmp/x', { dataDir });
    createUser(db, { id: userId, email: `${userId}@x.test`, passwordHash: 'h', displayName: userId });
    db.prepare(`UPDATE users SET points_balance = ? WHERE id = ?`).run(initialBalance, userId);
    return db;
  }

  function getBalance(userId: string): number {
    const db = openDatabase('/tmp/x', { dataDir });
    const row = db.prepare(`SELECT points_balance FROM users WHERE id = ?`).get(userId) as { points_balance: number };
    return row.points_balance;
  }

  function getConsumeTransactions(userId: string) {
    const db = openDatabase('/tmp/x', { dataDir });
    return db.prepare(
      `SELECT id, kind, amount, description FROM point_transactions WHERE user_id = ? AND kind = 'consume'`,
    ).all(userId);
  }

  it('imageTaskWithSufficientBalance_deducts', () => {
    const userId = 'u1';
    const initialBalance = 100;
    const cost = 10;
    seedUserWithPoints(userId, initialBalance);

    const result = consumePointsTracked(
      openDatabase('/tmp/x', { dataDir }),
      userId,
      cost,
      'media task (image)',
    );

    expect(result).toEqual({ ok: true, txId: expect.stringContaining('ptx_') });
    expect(getBalance(userId)).toBe(initialBalance - cost);

    const consumes = getConsumeTransactions(userId);
    expect(consumes).toHaveLength(1);
    const tx = consumes[0] as { amount: number; description: string };
    expect(tx.amount).toBe(-cost);
    expect(tx.description).toBe('media task (image)');
  });

  it('videoTaskWithSufficientBalance_deducts', () => {
    const userId = 'u2';
    const initialBalance = 100;
    const cost = 50;
    seedUserWithPoints(userId, initialBalance);

    const result = consumePointsTracked(
      openDatabase('/tmp/x', { dataDir }),
      userId,
      cost,
      'media task (video)',
    );

    expect(result).toEqual({ ok: true, txId: expect.stringContaining('ptx_') });
    expect(getBalance(userId)).toBe(initialBalance - cost);

    const consumes = getConsumeTransactions(userId);
    expect(consumes).toHaveLength(1);
    const tx = consumes[0] as { amount: number; description: string };
    expect(tx.amount).toBe(-cost);
    expect(tx.description).toBe('media task (video)');
  });

  it('refunds the same consumed transaction exactly once', () => {
    const db = seedUserWithPoints('u3', 30);
    const consumed = consumePointsTracked(db, 'u3', 7, 'image generation');
    expect(consumed.ok).toBe(true);
    if (!consumed.ok) return;
    const first = refundPoints(db, 'u3', 7, 'media_task_failed', { refTxId: consumed.txId });
    const second = refundPoints(db, 'u3', 7, 'media_task_failed', { refTxId: consumed.txId });
    expect(second).toEqual(first);
    expect(getBalance('u3')).toBe(30);
    expect(db.prepare(`SELECT COUNT(*) AS count FROM point_transactions WHERE user_id = ? AND kind = 'refund'`).get('u3')).toEqual({ count: 1 });
  });
});
