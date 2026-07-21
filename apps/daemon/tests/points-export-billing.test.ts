import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  closeDatabase,
  consumePointsTracked,
  createUser,
  openDatabase,
} from '../src/db.js';

describe('points-export-billing', () => {
  let dataDir: string;

  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-export-billing-'));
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

  it('exportWithSufficientBalance_deductsAndSucceeds', () => {
    const userId = 'u1';
    const initialBalance = 100;
    const cost = 20;
    seedUserWithPoints(userId, initialBalance);

    const result = consumePointsTracked(
      openDatabase('/tmp/x', { dataDir }),
      userId,
      cost,
      'export (html)',
    );

    expect(result).toEqual({ ok: true, txId: expect.stringContaining('ptx_') });
    expect(getBalance(userId)).toBe(initialBalance - cost);

    const consumes = getConsumeTransactions(userId);
    expect(consumes).toHaveLength(1);
    const tx = consumes[0] as { amount: number; description: string };
    expect(tx.amount).toBe(-cost);
    expect(tx.description).toBe('export (html)');
  });

  it('exportWithInsufficientBalance_returns402', () => {
    const userId = 'u2';
    const initialBalance = 5;
    const cost = 20; // more than balance
    seedUserWithPoints(userId, initialBalance);

    const result = consumePointsTracked(
      openDatabase('/tmp/x', { dataDir }),
      userId,
      cost,
      'export (html)',
    );

    expect(result).toEqual({ ok: false });
    expect(getBalance(userId)).toBe(initialBalance); // unchanged

    const consumes = getConsumeTransactions(userId);
    expect(consumes).toHaveLength(0); // no consume transaction written
  });

  it('exportMarkdownWithSufficientBalance_deducts', () => {
    const userId = 'u3';
    const initialBalance = 100;
    const cost = 15;
    seedUserWithPoints(userId, initialBalance);

    const result = consumePointsTracked(
      openDatabase('/tmp/x', { dataDir }),
      userId,
      cost,
      'export (markdown)',
    );

    expect(result).toEqual({ ok: true, txId: expect.stringContaining('ptx_') });
    expect(getBalance(userId)).toBe(initialBalance - cost);

    const consumes = getConsumeTransactions(userId);
    expect(consumes).toHaveLength(1);
    const tx = consumes[0] as { amount: number; description: string };
    expect(tx.amount).toBe(-cost);
    expect(tx.description).toBe('export (markdown)');
  });
});
