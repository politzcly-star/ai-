import {
  consumePointsTracked as dbConsumePointsTracked,
  getAiConfig as dbGetAiConfig,
  getUserById as dbGetUserById,
  refundPoints as dbRefundPoints,
  type AiConfig,
  type DbUser,
  type SqliteDb,
} from '../../db.js';

export const PROXY_INSUFFICIENT_POINTS_MESSAGE =
  '\u79ef\u5206\u4e0d\u8db3\uff0c\u8bf7\u5145\u503c\u540e\u518d\u8bd5';

type ApiErrorCode = string;
type ConsumedPoints = { ok: true; txId: string } | { ok: false };

type ProxyBillingErrorBody = {
  error: { code: ApiErrorCode; message: string };
};

export type ProxyBillingPreflightResult =
  | {
      ok: true;
      userId: string;
      apiKey: string;
      baseUrl: string;
      model: string;
      costPerCall: number;
      provider: AiConfig['provider'];
    }
  | { ok: false; status: 401 | 402 | 503; body: ProxyBillingErrorBody };

export interface ProxyBillingPort {
  preflight: (authUserId: string | null | undefined) => ProxyBillingPreflightResult;
  consumeForCall: (
    userId: string,
    cost: number,
    description: string,
  ) => ConsumedPoints;
  refundIfConsumed: (
    userId: string,
    cost: number,
    consumed: ConsumedPoints,
    reason: string,
  ) => void;
}

interface ProxyBillingDeps {
  db: SqliteDb;
  getAiConfig?: (db: SqliteDb) => AiConfig | null;
  getUserById?: (db: SqliteDb, userId: string) => Pick<DbUser, 'id' | 'pointsBalance'> | null;
  consumePointsTracked?: (
    db: SqliteDb,
    userId: string,
    amount: number,
    description: string,
  ) => ConsumedPoints;
  refundPoints?: (
    db: SqliteDb,
    userId: string,
    amount: number,
    reason: string,
    metadata?: Record<string, unknown>,
  ) => unknown;
  logger?: Pick<typeof console, 'error'>;
}

export function resolveProxyCost(cfg: Pick<AiConfig, 'costPerCall'>): number {
  return Math.max(0, Number(cfg.costPerCall) || 0);
}

export function createProxyBillingPort(deps: ProxyBillingDeps): ProxyBillingPort {
  const {
    db,
    getAiConfig = dbGetAiConfig,
    getUserById = dbGetUserById,
    consumePointsTracked = dbConsumePointsTracked,
    refundPoints = dbRefundPoints,
    logger = console,
  } = deps;

  return {
    preflight(authUserId) {
      if (!authUserId) {
        return routeError(401, 'UNAUTHORIZED', 'Authentication required');
      }
      const user = getUserById(db, authUserId);
      if (!user) {
        return routeError(401, 'UNAUTHORIZED', 'User not found');
      }
      const cfg = getAiConfig(db);
      if (!cfg || !cfg.enabled) {
        return routeError(
          503,
          'SERVICE_UNAVAILABLE',
          'AI service is not configured by administrator',
        );
      }
      if (!cfg.apiKey || !cfg.baseUrl || !cfg.model) {
        return routeError(503, 'SERVICE_UNAVAILABLE', 'AI configuration is incomplete');
      }
      const costPerCall = resolveProxyCost(cfg);
      if (costPerCall > 0 && user.pointsBalance < costPerCall) {
        return routeError(402, 'INSUFFICIENT_POINTS', PROXY_INSUFFICIENT_POINTS_MESSAGE);
      }
      return {
        ok: true,
        userId: user.id,
        apiKey: cfg.apiKey,
        baseUrl: cfg.baseUrl,
        model: cfg.model,
        costPerCall,
        provider: cfg.provider,
      };
    },

    consumeForCall(userId, cost, description) {
      if (cost <= 0) {
        return { ok: true, txId: '' };
      }
      try {
        const result = consumePointsTracked(db, userId, cost, description);
        return result.ok ? { ok: true, txId: result.txId } : { ok: false };
      } catch (err) {
        logger.error(`[proxy] consume error: ${errorMessage(err)}`);
        return { ok: false };
      }
    },

    refundIfConsumed(userId, cost, consumed, reason) {
      if (!consumed.ok) return;
      if (cost <= 0) return;
      try {
        refundPoints(db, userId, cost, reason, { refTxId: consumed.txId });
      } catch (err) {
        logger.error(`[proxy] refund failed: ${errorMessage(err)}`);
      }
    },
  };
}

function routeError(
  status: 401 | 402 | 503,
  code: ApiErrorCode,
  message: string,
): { ok: false; status: 401 | 402 | 503; body: ProxyBillingErrorBody } {
  return {
    ok: false,
    status,
    body: { error: { code, message } },
  };
}

function errorMessage(err: unknown): string {
  return (err as Error)?.message;
}
