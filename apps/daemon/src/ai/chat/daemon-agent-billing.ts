import type { Response } from 'express';

import type { AuthContext } from '../../auth-routes.js';
import type { AiConfig, DbUser, SqliteDb } from '../../db.js';
import type { CompatApiErrorInit } from '../../http/api-errors.js';

export const DAEMON_AGENT_INSUFFICIENT_POINTS_MESSAGE = '积分不足，请充值后再试';
export const DAEMON_AGENT_AUTH_REQUIRED_MESSAGE = '请先登录后再使用 AI 助手';
export const DAEMON_AGENT_UNAVAILABLE_MESSAGE = '当前选择的 AI 助手暂时不可用，请稍后重试或联系管理员检查服务配置。';
export const DAEMON_AGENT_EXECUTION_FAILED_MESSAGE = 'AI 助手执行失败，请稍后重试或联系管理员检查本机 Agent 配置。';

export type DaemonAgentBilling = {
  charged?: boolean;
  userId: string;
  cost: number;
  txId: string | null;
  [key: string]: unknown;
};

export type DaemonAgentBillingRun = {
  id: string;
  clientRequestId?: string | null;
  billing?: {
    kind: 'daemon-agent';
    userId: string;
    cost: number;
    txId: string;
  };
  [key: string]: unknown;
};

export type DaemonAgentTerminalStatus = {
  status: string;
  [key: string]: unknown;
};

export type DaemonAgentBillingDeps = {
  db: SqliteDb;
  sendApiError: (
    res: Response,
    status: number,
    code: string,
    message: string,
    init?: CompatApiErrorInit,
  ) => Response;
  getAiConfig: (db: SqliteDb) => Pick<AiConfig, 'costPerCall'> | null;
  getUserById: (db: SqliteDb, userId: string) => Pick<DbUser, 'pointsBalance'> | null;
  consumePointsTracked: (
    db: SqliteDb,
    userId: string,
    amount: number,
    description: string,
    metadata?: Record<string, unknown>,
  ) => { ok: true; txId: string } | { ok: false };
  refundPoints: (
    db: SqliteDb,
    userId: string,
    amount: number,
    reason: string,
    metadata?: Record<string, unknown>,
  ) => unknown;
  runs: {
    onTerminal: (
      run: DaemonAgentBillingRun,
      finalizer: (status: DaemonAgentTerminalStatus) => void,
    ) => unknown;
  };
  consoleError?: (...args: unknown[]) => void;
};

export function createDaemonAgentBillingHelpers(deps: DaemonAgentBillingDeps) {
  const {
    db,
    sendApiError,
    getAiConfig,
    getUserById,
    consumePointsTracked,
    refundPoints,
    runs,
    consoleError = console.error,
  } = deps;

  const resolveDaemonAgentCost = () => {
    const cfg = getAiConfig(db);
    const raw = Number(cfg?.costPerCall ?? 1);
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 1;
  };

  const prepareDaemonAgentBilling = (
    res: Response,
    user: AuthContext | null,
  ): DaemonAgentBilling | null => {
    if (!user) {
      sendApiError(res, 401, 'UNAUTHORIZED', DAEMON_AGENT_AUTH_REQUIRED_MESSAGE);
      return null;
    }
    const userRow = getUserById(db, user.userId);
    if (!userRow) {
      sendApiError(res, 401, 'UNAUTHORIZED', DAEMON_AGENT_AUTH_REQUIRED_MESSAGE);
      return null;
    }
    const cost = resolveDaemonAgentCost();
    if (cost <= 0) {
      return { charged: false, userId: user.userId, cost, txId: null };
    }
    if (userRow.pointsBalance < cost) {
      sendApiError(res, 402, 'INSUFFICIENT_POINTS', DAEMON_AGENT_INSUFFICIENT_POINTS_MESSAGE, {
        details: { required: cost, balance: userRow.pointsBalance },
      });
      return null;
    }
    try {
      const consumed = consumePointsTracked(db, user.userId, cost, 'daemon agent call', {
        surface: 'daemon-agent',
      });
      if (!consumed.ok) {
        sendApiError(res, 402, 'INSUFFICIENT_POINTS', DAEMON_AGENT_INSUFFICIENT_POINTS_MESSAGE, {
          details: { required: cost },
        });
        return null;
      }
      return { charged: true, userId: user.userId, cost, txId: consumed.txId };
    } catch (err) {
      consoleError(`[daemon-agent-billing] consume failed: ${err?.message ?? err}`);
      sendApiError(res, 500, 'INTERNAL_ERROR', '积分扣费失败，请稍后重试');
      return null;
    }
  };

  const attachDaemonAgentBillingFinalizer = (
    run: DaemonAgentBillingRun,
    billing: DaemonAgentBilling,
  ) => {
    if (!billing?.charged || !billing.txId || billing.cost <= 0) return;
    run.billing = {
      kind: 'daemon-agent',
      userId: billing.userId,
      cost: billing.cost,
      txId: billing.txId,
    };
    runs.onTerminal(run, (status) => {
      if (status.status === 'succeeded') return;
      try {
        refundPoints(db, billing.userId, billing.cost, 'daemon_agent_failed', {
          refTxId: billing.txId,
          runId: run.id,
          status: status.status,
          clientRequestId: run.clientRequestId ?? undefined,
        });
      } catch (err) {
        consoleError(`[daemon-agent-billing] refund failed run=${run.id}: ${err?.message ?? err}`);
      }
    });
  };

  return {
    resolveDaemonAgentCost,
    prepareDaemonAgentBilling,
    attachDaemonAgentBillingFinalizer,
  };
}
