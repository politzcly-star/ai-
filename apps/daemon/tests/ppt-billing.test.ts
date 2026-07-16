import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import {
  createPptBillingPort,
  resolvePptAgentCost,
} from '../src/ai/billing/ppt-billing.js';
import { closeDatabase, createUser, openDatabase, type AiConfig, type DbUser, type SqliteDb } from '../src/db.js';

describe('ppt billing port', () => {
  it('preserves the PPT agent cost calculation rule', () => {
    expect(resolvePptAgentCost(null)).toBe(1);
    expect(resolvePptAgentCost({ costPerCall: 2.4 } as Pick<AiConfig, 'costPerCall'>)).toBe(2);
    expect(resolvePptAgentCost({ costPerCall: 2.5 } as Pick<AiConfig, 'costPerCall'>)).toBe(3);
    expect(resolvePptAgentCost({ costPerCall: -2 } as Pick<AiConfig, 'costPerCall'>)).toBe(0);
  });

  it('returns the existing unauthorized result when the user is missing', () => {
    const harness = createHarness({ userExists: false });

    const result = harness.port.preflight('usr_missing', { costPerCall: 7 } as Pick<AiConfig, 'costPerCall'>);

    expect(result).toEqual({
      ok: false,
      status: 401,
      body: { error: { code: 'UNAUTHORIZED', message: 'User not found' } },
    });
    expect(harness.consumePointsTracked).not.toHaveBeenCalled();
  });

  it('returns the existing insufficient points result without consuming', () => {
    const harness = createHarness({ pointsBalance: 6 });

    const result = harness.port.preflight('usr_low', { costPerCall: 7 } as Pick<AiConfig, 'costPerCall'>);

    expect(result).toEqual({
      ok: false,
      status: 402,
      body: {
        error: {
          code: 'INSUFFICIENT_POINTS',
          message: '积分不足，请充值后再试',
        },
      },
    });
    expect(harness.consumePointsTracked).not.toHaveBeenCalled();
  });

  it('allows zero-cost requests without post-write consumption', () => {
    const harness = createHarness({ pointsBalance: 0 });

    const preflight = harness.port.preflight('usr_zero', { costPerCall: -1 } as Pick<AiConfig, 'costPerCall'>);
    const consumed = harness.port.consumeAfterArtifacts('usr_zero', 0, metadata());

    expect(preflight).toEqual({ ok: true, cost: 0 });
    expect(consumed).toEqual({ ok: true, consumed: null });
    expect(harness.consumePointsTracked).not.toHaveBeenCalled();
  });

  it('consumes after artifacts with the existing description and metadata', () => {
    const harness = createHarness({ pointsBalance: 20 });

    const result = harness.port.consumeAfterArtifacts('usr_ok', 7, metadata());

    expect(result).toEqual({ ok: true, consumed: { ok: true, txId: 'ptx_ppt' } });
    expect(harness.consumePointsTracked).toHaveBeenCalledWith(
      harness.db,
      'usr_ok',
      7,
      'ppt agent deck',
      {
        surface: 'ppt-agent',
        projectId: 'proj_1',
        pptxFile: 'deck.pptx',
        previewFile: 'deck-preview.html',
        slideCount: 3,
        language: 'en-US',
      },
    );
  });

  it('returns the existing insufficient points result when post-write consume fails', () => {
    const harness = createHarness({
      consumePointsTracked: vi.fn(() => ({ ok: false as const })),
    });

    const result = harness.port.consumeAfterArtifacts('usr_race', 7, metadata());

    expect(result).toEqual({
      ok: false,
      status: 402,
      body: {
        error: {
          code: 'INSUFFICIENT_POINTS',
          message: '积分不足，请充值后再试',
        },
      },
    });
  });

  it('refunds a consumed Design Run transaction with an idempotent refTxId', () => {
    const harness = createHarness();
    const consumed = { ok: true as const, txId: 'ptx_deadline' };

    harness.port.refundConsumed('usr_deadline', 7, consumed, metadata());

    expect(harness.refundPoints).toHaveBeenCalledOnce();
    expect(harness.refundPoints).toHaveBeenCalledWith(
      harness.db,
      'usr_deadline',
      7,
      'ppt_design_run_deadline',
      {
        refTxId: 'ptx_deadline',
        surface: 'ppt-design-run',
        projectId: 'proj_1',
        pptxFile: 'deck.pptx',
        previewFile: 'deck-preview.html',
      },
    );
  });

  it('does not refund a zero-cost Design Run', () => {
    const harness = createHarness();

    harness.port.refundConsumed('usr_zero', 0, { ok: true, txId: 'ptx_zero' }, metadata());

    expect(harness.refundPoints).not.toHaveBeenCalled();
  });

  it('uses the real refTxId ledger guard to make a repeated refund exactly once', () => {
    const dataDir = mkdtempSync(path.join(tmpdir(), 'ppt-billing-refund-'));
    try {
      const db = openDatabase('/tmp/ppt-billing', { dataDir });
      createUser(db, {
        id: 'usr_real_refund',
        email: 'usr_real_refund@example.test',
        passwordHash: 'h',
        displayName: 'PPT billing refund',
      });
      db.prepare(`UPDATE users SET points_balance = 20 WHERE id = ?`).run('usr_real_refund');
      const port = createPptBillingPort({ db });
      const consumed = port.consumeAfterArtifacts('usr_real_refund', 7, metadata());
      if (consumed.ok === false || !consumed.consumed?.ok) throw new Error('fixture consume failed');

      port.refundConsumed('usr_real_refund', 7, consumed.consumed, metadata());
      port.refundConsumed('usr_real_refund', 7, consumed.consumed, metadata());

      const user = db.prepare(`SELECT points_balance AS balance FROM users WHERE id = ?`).get('usr_real_refund') as { balance: number };
      const refunds = db.prepare(`SELECT id FROM point_transactions WHERE user_id = ? AND kind = 'refund'`).all('usr_real_refund');
      expect(user.balance).toBe(20);
      expect(refunds).toHaveLength(1);
    } finally {
      closeDatabase();
      rmSync(dataDir, { recursive: true, force: true });
    }
  });
});

function metadata() {
  return {
    projectId: 'proj_1',
    pptxFile: 'deck.pptx',
    previewFile: 'deck-preview.html',
    slideCount: 3,
    language: 'en-US',
  };
}

function createHarness(options: {
  pointsBalance?: number;
  userExists?: boolean;
  consumePointsTracked?: ReturnType<typeof vi.fn>;
  refundPoints?: ReturnType<typeof vi.fn>;
} = {}) {
  const db = {} as SqliteDb;
  const getUserById = vi.fn(() =>
    options.userExists === false
      ? null
      : ({ pointsBalance: options.pointsBalance ?? 100 } as Pick<DbUser, 'pointsBalance'>),
  );
  const consumePointsTracked = options.consumePointsTracked
    ?? vi.fn(() => ({ ok: true as const, txId: 'ptx_ppt' }));
  const refundPoints = options.refundPoints
    ?? vi.fn(() => ({ txId: 'rfx_ppt', balance: 100 }));
  const port = createPptBillingPort({
    db,
    getUserById,
    consumePointsTracked,
    refundPoints,
  });

  return {
    db,
    port,
    consumePointsTracked,
    refundPoints,
  };
}
