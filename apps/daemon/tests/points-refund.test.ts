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

describe('points-refund', () => {
  let dataDir: string;
  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-refund-'));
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

  function getTransactionsByKind(userId: string, kind: string) {
    const db = openDatabase('/tmp/x', { dataDir });
    return db.prepare(
      `SELECT id, kind, amount, metadata_json FROM point_transactions WHERE user_id = ? AND kind = ?`,
    ).all(userId, kind);
  }

  it('consumeSuccess_noRefund', () => {
    const userId = 'u1';
    const initialBalance = 5000;
    const consumeAmount = 100;
    seedUserWithPoints(userId, initialBalance);

    const result = consumePointsTracked(
      openDatabase('/tmp/x', { dataDir }),
      userId,
      consumeAmount,
      'test consume',
    );

    expect(result).toEqual({ ok: true, txId: expect.stringContaining('ptx_') });
    expect(getBalance(userId)).toBe(initialBalance - consumeAmount);

    const refunds = getTransactionsByKind(userId, 'refund');
    expect(refunds).toHaveLength(0);

    const consumes = getTransactionsByKind(userId, 'consume');
    expect(consumes).toHaveLength(1);
  });

  it('upstreamError_refunds', () => {
    const userId = 'u2';
    const initialBalance = 5000;
    const consumeAmount = 100;
    seedUserWithPoints(userId, initialBalance);

    consumePointsTracked(
      openDatabase('/tmp/x', { dataDir }),
      userId,
      consumeAmount,
      'test consume',
    );

    refundPoints(
      openDatabase('/tmp/x', { dataDir }),
      userId,
      consumeAmount,
      'upstream_error',
    );

    expect(getBalance(userId)).toBe(initialBalance);

    const refunds = getTransactionsByKind(userId, 'refund');
    expect(refunds).toHaveLength(1);
    const refundTx = refunds[0] as { metadata_json: string };
    const meta = JSON.parse(refundTx.metadata_json);
    expect(meta.reason).toBe('upstream_error');
  });

  it('upstreamNon2xx_refunds', () => {
    const userId = 'u3';
    const initialBalance = 5000;
    const consumeAmount = 100;
    seedUserWithPoints(userId, initialBalance);

    consumePointsTracked(
      openDatabase('/tmp/x', { dataDir }),
      userId,
      consumeAmount,
      'test consume',
    );

    refundPoints(
      openDatabase('/tmp/x', { dataDir }),
      userId,
      consumeAmount,
      'upstream_non_2xx',
    );

    expect(getBalance(userId)).toBe(initialBalance);

    const refunds = getTransactionsByKind(userId, 'refund');
    expect(refunds).toHaveLength(1);
    const refundTx = refunds[0] as { metadata_json: string };
    const meta = JSON.parse(refundTx.metadata_json);
    expect(meta.reason).toBe('upstream_non_2xx');
  });

  it('sseStreamAborted_refunds', () => {
    const userId = 'u4';
    const initialBalance = 5000;
    const consumeAmount = 100;
    seedUserWithPoints(userId, initialBalance);

    consumePointsTracked(
      openDatabase('/tmp/x', { dataDir }),
      userId,
      consumeAmount,
      'test consume',
    );

    refundPoints(
      openDatabase('/tmp/x', { dataDir }),
      userId,
      consumeAmount,
      'sse_stream_aborted',
    );

    expect(getBalance(userId)).toBe(initialBalance);

    const refunds = getTransactionsByKind(userId, 'refund');
    expect(refunds).toHaveLength(1);
    const refundTx = refunds[0] as { metadata_json: string };
    const meta = JSON.parse(refundTx.metadata_json);
    expect(meta.reason).toBe('sse_stream_aborted');
  });

  it('concurrentDedup_noBalanceChange', () => {
    const userId = 'u5';
    const initialBalance = 50;
    const consumeAmount = 100; // more than balance
    seedUserWithPoints(userId, initialBalance);

    const result = consumePointsTracked(
      openDatabase('/tmp/x', { dataDir }),
      userId,
      consumeAmount,
      'test consume',
    );

    expect(result).toEqual({ ok: false });
    expect(getBalance(userId)).toBe(initialBalance);

    const refunds = getTransactionsByKind(userId, 'refund');
    expect(refunds).toHaveLength(0);

    const consumes = getTransactionsByKind(userId, 'consume');
    expect(consumes).toHaveLength(0);
  });
});
