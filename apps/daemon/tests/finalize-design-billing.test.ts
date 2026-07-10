import { describe, expect, it, vi } from 'vitest';

import {
  createFinalizeBillingPort,
  FINALIZE_DESIGN_DESCRIPTION,
  FINALIZE_INSUFFICIENT_POINTS_MESSAGE,
} from '../src/ai/billing/finalize-design-billing.js';
import type { AiConfig, DbUser, SqliteDb } from '../src/db.js';

describe('finalize design billing port', () => {
  it('defaults cost to one point when AI config is missing', () => {
    const harness = createHarness({ costPerCall: null, pointsBalance: 1 });

    const result = harness.port.preflightAndConsume('usr_default');

    expect(result).toEqual({
      ok: true,
      costPerCall: 1,
      consumed: { ok: true, txId: 'ptx_finalize' },
    });
    expect(harness.consumePointsTracked).toHaveBeenCalledWith(
      harness.db,
      'usr_default',
      1,
      FINALIZE_DESIGN_DESCRIPTION,
    );
  });

  it('normalizes falsy and non-positive finalize cost to zero before consume', () => {
    for (const costPerCall of [0, -3, Number.NaN]) {
      const harness = createHarness({ costPerCall, pointsBalance: 0 });

      const result = harness.port.preflightAndConsume('usr_zero_cost');

      expect(result).toEqual({
        ok: true,
        costPerCall: 0,
        consumed: { ok: true, txId: 'ptx_finalize' },
      });
      expect(harness.consumePointsTracked).toHaveBeenCalledWith(
        harness.db,
        'usr_zero_cost',
        0,
        FINALIZE_DESIGN_DESCRIPTION,
      );
    }
  });

  it('returns the route-compatible unauthorized result when the user is missing', () => {
    const harness = createHarness({ userExists: false });

    const result = harness.port.preflightAndConsume('usr_missing');

    expect(result).toEqual({
      ok: false,
      status: 401,
      body: { error: { code: 'UNAUTHORIZED', message: 'User not found' } },
    });
    expect(harness.consumePointsTracked).not.toHaveBeenCalled();
  });

  it('returns the route-compatible insufficient points result without consuming', () => {
    const harness = createHarness({ costPerCall: 7, pointsBalance: 6 });

    const result = harness.port.preflightAndConsume('usr_low');

    expect(result).toEqual({
      ok: false,
      status: 402,
      body: {
        error: {
          code: 'INSUFFICIENT_POINTS',
          message: FINALIZE_INSUFFICIENT_POINTS_MESSAGE,
        },
      },
    });
    expect(FINALIZE_INSUFFICIENT_POINTS_MESSAGE).toBe('积分不足，请充值后再试');
    expect(harness.consumePointsTracked).not.toHaveBeenCalled();
  });

  it('consumes the configured finalize cost with the existing transaction description', () => {
    const harness = createHarness({ costPerCall: 4, pointsBalance: 10 });

    const result = harness.port.preflightAndConsume('usr_ok');

    expect(result).toEqual({
      ok: true,
      costPerCall: 4,
      consumed: { ok: true, txId: 'ptx_finalize' },
    });
    expect(harness.consumePointsTracked).toHaveBeenCalledWith(
      harness.db,
      'usr_ok',
      4,
      FINALIZE_DESIGN_DESCRIPTION,
    );
  });

  it('refunds consumed points with the existing metadata and reason', () => {
    const harness = createHarness();

    harness.port.refundOnError(
      'usr_refund',
      5,
      { ok: true, txId: 'ptx_ref' },
      'upstream_non_2xx',
    );

    expect(harness.refundPoints).toHaveBeenCalledWith(
      harness.db,
      'usr_refund',
      5,
      'upstream_non_2xx',
      { refTxId: 'ptx_ref' },
    );
    expect(harness.logger.error).not.toHaveBeenCalled();
  });

  it('swallows refund errors and keeps the existing refund-failure log', () => {
    const refundPoints = vi.fn(() => {
      throw new Error('refund exploded');
    });
    const harness = createHarness({ refundPoints });

    expect(() => {
      harness.port.refundOnError(
        'usr_refund_fail',
        3,
        { ok: true, txId: 'ptx_fail' },
        'upstream_error',
      );
    }).not.toThrow();

    expect(harness.logger.error).toHaveBeenCalledTimes(1);
    expect(harness.logger.error).toHaveBeenCalledWith(
      '[finalize/anthropic] refund failed: refund exploded',
    );
  });

  it('does not refund or log when consume returned ok=false', () => {
    const harness = createHarness();

    harness.port.refundOnError(
      'usr_not_consumed',
      2,
      { ok: false },
      'sse_stream_aborted',
    );

    expect(harness.refundPoints).not.toHaveBeenCalled();
    expect(harness.logger.error).not.toHaveBeenCalled();
  });
});

function createHarness(options: {
  costPerCall?: number | null;
  pointsBalance?: number;
  userExists?: boolean;
  refundPoints?: ReturnType<typeof vi.fn>;
} = {}) {
  const db = {} as SqliteDb;
  const getAiConfig = vi.fn(() =>
    options.costPerCall === null
      ? null
      : ({ costPerCall: options.costPerCall ?? 1 } as Pick<AiConfig, 'costPerCall'>),
  );
  const getUserById = vi.fn(() =>
    options.userExists === false
      ? null
      : ({ pointsBalance: options.pointsBalance ?? 100 } as Pick<DbUser, 'pointsBalance'>),
  );
  const consumePointsTracked = vi.fn(() => ({ ok: true as const, txId: 'ptx_finalize' }));
  const refundPoints = options.refundPoints ?? vi.fn();
  const logger = { error: vi.fn() };
  const port = createFinalizeBillingPort({
    db,
    getAiConfig,
    getUserById,
    consumePointsTracked,
    refundPoints,
    logger,
  });

  return {
    db,
    port,
    consumePointsTracked,
    refundPoints,
    logger,
  };
}
