import { describe, expect, it, vi } from 'vitest';

import {
  createPptBillingPort,
  resolvePptAgentCost,
} from '../src/ai/billing/ppt-billing.js';
import type { AiConfig, DbUser, SqliteDb } from '../src/db.js';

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
          message: '\u79ef\u5206\u4e0d\u8db3\uff0c\u8bf7\u5145\u503c\u540e\u518d\u8bd5',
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
          message: '\u79ef\u5206\u4e0d\u8db3\uff0c\u8bf7\u5145\u503c\u540e\u518d\u8bd5',
        },
      },
    });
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
} = {}) {
  const db = {} as SqliteDb;
  const getUserById = vi.fn(() =>
    options.userExists === false
      ? null
      : ({ pointsBalance: options.pointsBalance ?? 100 } as Pick<DbUser, 'pointsBalance'>),
  );
  const consumePointsTracked = options.consumePointsTracked
    ?? vi.fn(() => ({ ok: true as const, txId: 'ptx_ppt' }));
  const port = createPptBillingPort({
    db,
    getUserById,
    consumePointsTracked,
  });

  return {
    db,
    port,
    consumePointsTracked,
  };
}
