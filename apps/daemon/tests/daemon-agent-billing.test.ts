import type { Response } from 'express';

import { describe, expect, it, vi } from 'vitest';

import type { AuthContext } from '../src/auth-routes.js';
import type { AiConfig, SqliteDb } from '../src/db.js';
import {
  DAEMON_AGENT_AUTH_REQUIRED_MESSAGE,
  DAEMON_AGENT_INSUFFICIENT_POINTS_MESSAGE,
  createDaemonAgentBillingHelpers,
  type DaemonAgentBillingRun,
  type DaemonAgentTerminalStatus,
} from '../src/ai/chat/daemon-agent-billing.js';

type ErrorCall = {
  status: number;
  code: string;
  message: string;
  init?: Record<string, unknown>;
};

function createHarness(options: {
  costPerCall?: unknown;
  userBalance?: number | null;
  consumeResult?: { ok: true; txId: string } | { ok: false };
  consumeThrows?: Error;
} = {}) {
  const db = {} as SqliteDb;
  const res = {} as Response;
  const errors: ErrorCall[] = [];
  const terminalFinalizers: Array<(status: DaemonAgentTerminalStatus) => void> = [];
  const refundPoints = vi.fn();
  const consumePointsTracked = vi.fn(() => {
    if (options.consumeThrows) throw options.consumeThrows;
    return options.consumeResult ?? { ok: true as const, txId: 'ptx_test' };
  });
  const helpers = createDaemonAgentBillingHelpers({
    db,
    sendApiError: (_res, status, code, message, init) => {
      errors.push({ status, code, message, init });
      return _res;
    },
    getAiConfig: () => (
      options.costPerCall === undefined
        ? null
        : ({ costPerCall: options.costPerCall } as Pick<AiConfig, 'costPerCall'>)
    ),
    getUserById: (_db, userId) => {
      if (options.userBalance === null) return null;
      return { id: userId, pointsBalance: options.userBalance ?? 100 };
    },
    consumePointsTracked,
    refundPoints,
    runs: {
      onTerminal: (_run, finalizer) => {
        terminalFinalizers.push(finalizer);
      },
    },
    consoleError: vi.fn(),
  });
  const user: AuthContext = { userId: 'usr_1', email: 'u@example.test' };
  return {
    db,
    res,
    errors,
    helpers,
    user,
    consumePointsTracked,
    refundPoints,
    terminalFinalizers,
  };
}

describe('daemon agent billing helpers', () => {
  it('returns null and sends 401 for an unauthenticated user', () => {
    const harness = createHarness();

    const billing = harness.helpers.prepareDaemonAgentBilling(harness.res, null);

    expect(billing).toBeNull();
    expect(harness.errors).toEqual([{
      status: 401,
      code: 'UNAUTHORIZED',
      message: DAEMON_AGENT_AUTH_REQUIRED_MESSAGE,
      init: undefined,
    }]);
    expect(harness.consumePointsTracked).not.toHaveBeenCalled();
  });

  it('returns null and sends 401 when the user no longer exists', () => {
    const harness = createHarness({ userBalance: null });

    const billing = harness.helpers.prepareDaemonAgentBilling(harness.res, harness.user);

    expect(billing).toBeNull();
    expect(harness.errors).toEqual([{
      status: 401,
      code: 'UNAUTHORIZED',
      message: DAEMON_AGENT_AUTH_REQUIRED_MESSAGE,
      init: undefined,
    }]);
    expect(harness.consumePointsTracked).not.toHaveBeenCalled();
  });

  it('resolves cost fallback and rounding from ai config', () => {
    expect(createHarness().helpers.resolveDaemonAgentCost()).toBe(1);
    expect(createHarness({ costPerCall: undefined }).helpers.resolveDaemonAgentCost()).toBe(1);
    expect(createHarness({ costPerCall: 'not-a-number' }).helpers.resolveDaemonAgentCost()).toBe(1);
    expect(createHarness({ costPerCall: Number.POSITIVE_INFINITY }).helpers.resolveDaemonAgentCost()).toBe(1);
    expect(createHarness({ costPerCall: 0 }).helpers.resolveDaemonAgentCost()).toBe(1);
    expect(createHarness({ costPerCall: -3 }).helpers.resolveDaemonAgentCost()).toBe(1);
    expect(createHarness({ costPerCall: 1.49 }).helpers.resolveDaemonAgentCost()).toBe(1);
    expect(createHarness({ costPerCall: 1.5 }).helpers.resolveDaemonAgentCost()).toBe(2);
  });

  it('returns 402 with required and balance details when balance is insufficient', () => {
    const harness = createHarness({ costPerCall: 8, userBalance: 7 });

    const billing = harness.helpers.prepareDaemonAgentBilling(harness.res, harness.user);

    expect(billing).toBeNull();
    expect(harness.errors).toEqual([{
      status: 402,
      code: 'INSUFFICIENT_POINTS',
      message: DAEMON_AGENT_INSUFFICIENT_POINTS_MESSAGE,
      init: { details: { required: 8, balance: 7 } },
    }]);
    expect(harness.consumePointsTracked).not.toHaveBeenCalled();
  });

  it('returns 402 when consumePointsTracked reports insufficient points', () => {
    const harness = createHarness({
      costPerCall: 8,
      userBalance: 8,
      consumeResult: { ok: false },
    });

    const billing = harness.helpers.prepareDaemonAgentBilling(harness.res, harness.user);

    expect(billing).toBeNull();
    expect(harness.errors).toEqual([{
      status: 402,
      code: 'INSUFFICIENT_POINTS',
      message: DAEMON_AGENT_INSUFFICIENT_POINTS_MESSAGE,
      init: { details: { required: 8 } },
    }]);
  });

  it('returns 500 when consumePointsTracked throws', () => {
    const harness = createHarness({
      costPerCall: 8,
      userBalance: 8,
      consumeThrows: new Error('db unavailable'),
    });

    const billing = harness.helpers.prepareDaemonAgentBilling(harness.res, harness.user);

    expect(billing).toBeNull();
    expect(harness.errors).toEqual([{
      status: 500,
      code: 'INTERNAL_ERROR',
      message: '积分扣费失败，请稍后重试',
      init: undefined,
    }]);
  });

  it('returns charged billing with txId after a successful consume', () => {
    const harness = createHarness({
      costPerCall: 3,
      userBalance: 10,
      consumeResult: { ok: true, txId: 'ptx_ok' },
    });

    const billing = harness.helpers.prepareDaemonAgentBilling(harness.res, harness.user);

    expect(billing).toEqual({
      charged: true,
      userId: 'usr_1',
      cost: 3,
      txId: 'ptx_ok',
    });
    expect(harness.consumePointsTracked).toHaveBeenCalledWith(
      harness.db,
      'usr_1',
      3,
      'daemon agent call',
      { surface: 'daemon-agent' },
    );
  });

  it('does not refund succeeded runs and refunds failed or canceled terminal runs', () => {
    const harness = createHarness();
    const succeededRun: DaemonAgentBillingRun = { id: 'run_succeeded', clientRequestId: 'client_succeeded' };
    const failedRun: DaemonAgentBillingRun = { id: 'run_failed', clientRequestId: 'client_failed' };
    const canceledRun: DaemonAgentBillingRun = { id: 'run_canceled' };
    const billing = { charged: true, userId: 'usr_1', cost: 5, txId: 'ptx_ok' };

    harness.helpers.attachDaemonAgentBillingFinalizer(succeededRun, billing);
    harness.helpers.attachDaemonAgentBillingFinalizer(failedRun, billing);
    harness.helpers.attachDaemonAgentBillingFinalizer(canceledRun, billing);

    expect(succeededRun.billing).toEqual({
      kind: 'daemon-agent',
      userId: 'usr_1',
      cost: 5,
      txId: 'ptx_ok',
    });
    expect(failedRun.billing).toEqual(succeededRun.billing);
    expect(canceledRun.billing).toEqual(succeededRun.billing);

    harness.terminalFinalizers[0]?.({ status: 'succeeded' });
    harness.terminalFinalizers[1]?.({ status: 'failed' });
    harness.terminalFinalizers[2]?.({ status: 'canceled' });

    expect(harness.refundPoints).toHaveBeenCalledTimes(2);
    expect(harness.refundPoints).toHaveBeenNthCalledWith(
      1,
      harness.db,
      'usr_1',
      5,
      'daemon_agent_failed',
      {
        refTxId: 'ptx_ok',
        runId: 'run_failed',
        status: 'failed',
        clientRequestId: 'client_failed',
      },
    );
    expect(harness.refundPoints).toHaveBeenNthCalledWith(
      2,
      harness.db,
      'usr_1',
      5,
      'daemon_agent_failed',
      {
        refTxId: 'ptx_ok',
        runId: 'run_canceled',
        status: 'canceled',
        clientRequestId: undefined,
      },
    );
  });
});
