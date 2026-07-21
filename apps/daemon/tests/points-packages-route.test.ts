import http from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { buildPointsRouter } from '../src/auth-routes.js';
import {
  closeDatabase,
  consumePointsTracked,
  createSession,
  createUser,
  openDatabase,
} from '../src/db.js';
import { hashToken } from '../src/auth.js';

function startServer(db: ReturnType<typeof openDatabase>): Promise<{ url: string; close: () => Promise<void> }> {
  return new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    const router = buildPointsRouter(db);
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
    const res = await fetch(`${s.url}/packages`);
    expect(res.status).toBe(401);
    await s.close();
  });

  it('returns 3 recharge packages + currency + rate for an authenticated user', async () => {
    const db = openDatabase('/tmp/x', { dataDir });
    const u = createUser(db, { email: 'p1@x.test', passwordHash: 'h', displayName: 'P' });
    const tok = `tok_${Math.random().toString(36).slice(2, 20)}`;
    createSession(db, {
      id: `sess_${Math.random().toString(36).slice(2, 10)}`,
      userId: u.id,
      tokenHash: hashToken(tok),
      expiresAt: Date.now() + 3600_000,
    });
    const s = await startServer(db);
    const res = await fetch(`${s.url}/packages`, {
      headers: { Authorization: `Bearer ${tok}` },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      packages: Array<{ id: string; points: number; bonusPoints: number; priceCny: number }>;
      currency: string;
      pointsPerCny: number;
    };
    expect(body.currency).toBe('CNY');
    expect(body.pointsPerCny).toBe(10);
    expect(body.packages.map((p) => p.id)).toEqual([
      'pkg_100points', 'pkg_500points', 'pkg_1000points',
    ]);
    expect(body.packages[0]).toMatchObject({ points: 100, bonusPoints: 0, priceCny: 1000 });
    await s.close();
  });
});

describe('POST /api/points/refund', () => {
  let dataDir: string;
  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-points-refund-route-'));
    openDatabase('/tmp/nonexistent-repo', { dataDir });
  });
  afterEach(() => { closeDatabase(); });

  it('requires the caller\'s matching consume transaction and refunds it only once', async () => {
    const db = openDatabase('/tmp/x', { dataDir });
    const owner = createUser(db, { email: 'refund-owner@example.test', passwordHash: 'h' });
    const other = createUser(db, { email: 'refund-other@example.test', passwordHash: 'h' });
    db.prepare('UPDATE users SET points_balance = 100 WHERE id IN (?, ?)').run(owner.id, other.id);
    const ownerToken = 'refund-owner-token';
    const otherToken = 'refund-other-token';
    createSession(db, { id: 'refund-owner-session', userId: owner.id, tokenHash: hashToken(ownerToken), expiresAt: Date.now() + 3_600_000 });
    createSession(db, { id: 'refund-other-session', userId: other.id, tokenHash: hashToken(otherToken), expiresAt: Date.now() + 3_600_000 });
    const ownerConsume = consumePointsTracked(db, owner.id, 20, 'failed export');
    const otherConsume = consumePointsTracked(db, other.id, 20, 'failed export');
    expect(ownerConsume).toMatchObject({ ok: true });
    expect(otherConsume).toMatchObject({ ok: true });
    if (!ownerConsume.ok || !otherConsume.ok) return;

    const s = await startServer(db);
    const refund = (token: string, body: Record<string, unknown>) => fetch(`${s.url}/refund`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    try {
      const crossUser = await refund(otherToken, { amount: 20, refTxId: ownerConsume.txId });
      expect(crossUser.status).toBe(400);
      const arbitraryAmount = await refund(otherToken, { amount: 21, refTxId: otherConsume.txId });
      expect(arbitraryAmount.status).toBe(400);

      const first = await refund(otherToken, { amount: 20, refTxId: otherConsume.txId, reason: 'export_failed' });
      const second = await refund(otherToken, { amount: 20, refTxId: otherConsume.txId, reason: 'export_failed' });
      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      const firstBody = await first.json() as Record<string, unknown>;
      expect(await second.json()).toMatchObject(firstBody);
      expect(db.prepare(`SELECT points_balance FROM users WHERE id = ?`).get(other.id)).toEqual({ points_balance: 100 });
      expect(db.prepare(`SELECT COUNT(*) AS count FROM point_transactions WHERE user_id = ? AND kind = 'refund'`).get(other.id)).toEqual({ count: 1 });
    } finally {
      await s.close();
    }
  });
});
