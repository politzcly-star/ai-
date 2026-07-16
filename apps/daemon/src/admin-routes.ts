import express from 'express';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { SqliteDb } from './db.js';
import {
  listUsers,
  getAdminUserById,
  listTransactions,
  adminAddPoints,
  adminSetUserAdmin,
  getUserById,
  getPaymentConfig,
  upsertPaymentConfig,
  listAdminCardKeys,
  createCardKey,
  deleteCardKey,
  listAdminRechargeOrders,
  getAiConfig,
  upsertAiConfig,
  createAuditLog,
} from './db.js';
import { validateSession, AuthError } from './auth.js';
import { getTokenFromRequest, type AuthContext } from './auth-routes.js';

export interface AdminIdentity {
  userId: string;
  email: string;
  isAdmin: boolean;
}

function getAdminIdentity(req: Request, db: SqliteDb): { identity: AdminIdentity | null; authenticated: boolean } {
  const attachedUser = (req as Request & { odUser?: AuthContext }).odUser;
  const token = attachedUser ? null : getTokenFromRequest(req);
  const sessionUser = attachedUser ?? (token ? validateSession(token, db) : null);
  if (!sessionUser) return { identity: null, authenticated: false };
  const userId = 'userId' in sessionUser ? sessionUser.userId : sessionUser.id;
  const fullUser = getUserById(db, userId);
  if (!fullUser) return { identity: null, authenticated: false };
  if (!fullUser.isAdmin) return { identity: null, authenticated: true };
  return {
    identity: { userId: fullUser.id, email: fullUser.email, isAdmin: fullUser.isAdmin },
    authenticated: true,
  };
}

export function requireAdmin(db: SqliteDb): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const existing = (req as Request & { odAdmin?: AdminIdentity }).odAdmin;
    if (existing) {
      next();
      return;
    }
    const resolved = getAdminIdentity(req, db);
    if (!resolved.identity) {
      const status = resolved.authenticated ? 403 : 401;
      res.status(status).json({
        error: {
          code: resolved.authenticated ? 'FORBIDDEN' : 'UNAUTHORIZED',
          message: resolved.authenticated ? 'Admin access required' : 'Authentication required',
        },
      });
      return;
    }
    (req as Request & { odAdmin: AdminIdentity }).odAdmin = resolved.identity;
    next();
  };
}

function getClientIp(req: Request): string | null {
  const forwardedIp = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim();
  if (forwardedIp) return forwardedIp;
  return req.socket.remoteAddress ?? null;
}

export function buildAdminRouter(db: SqliteDb): ReturnType<typeof express.Router> {
  const router = express.Router();

  // POST /api/admin/login
  router.post('/login', async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body as { email?: string; password?: string };
      if (!email || !password) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Email and password are required' } });
        return;
      }
      const { login } = await import('./auth.js');
      const loginOptions: { userAgent?: string; ipAddress?: string } = {};
      if (req.headers['user-agent']) loginOptions.userAgent = req.headers['user-agent'] as string;
      const forwardedIp = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim();
      if (forwardedIp) loginOptions.ipAddress = forwardedIp;
      else if (req.socket.remoteAddress) loginOptions.ipAddress = req.socket.remoteAddress;
      const result = await login({ email, password }, db, loginOptions);
      const fullUser = getUserById(db, result.user.id);
      if (!fullUser || !fullUser.isAdmin) {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Admin access required' } });
        return;
      }
      res.json({ user: fullUser, token: result.token, expiresAt: result.expiresAt });
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
      } else {
        console.error('[admin/login]', err);
        res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Login failed' } });
      }
    }
  });

  // All routes below require admin auth
  router.use(requireAdmin(db));

  // GET /api/admin/me
  router.get('/me', (req: Request, res: Response) => {
    const admin = (req as Request & { odAdmin: AdminIdentity }).odAdmin;
    const user = getAdminUserById(db, admin.userId);
    if (!user) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found' } });
      return;
    }
    res.json({ user });
  });

  // GET /api/admin/users
  router.get('/users', (req: Request, res: Response) => {
    const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? '20'), 10), 1), 100);
    const offset = Math.max(parseInt(String(req.query.offset ?? '0'), 10), 0);
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const result = listUsers(db, { search, limit, offset });
    res.json({ users: result.users, total: result.total, limit, offset });
  });

  // GET /api/admin/users/:id
  router.get('/users/:id', (req: Request, res: Response) => {
    const id = req.params.id as string;
    const user = getAdminUserById(db, id);
    if (!user) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found' } });
      return;
    }
    res.json({ user });
  });

  // POST /api/admin/users/:id/points
  router.post('/users/:id/points', (req: Request, res: Response) => {
    const admin = (req as Request & { odAdmin: AdminIdentity }).odAdmin;
    const id = req.params.id as string;
    const { amount, description } = req.body as { amount?: number; description?: string };
    if (!amount || typeof amount !== 'number') {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Valid amount is required' } });
      return;
    }
    const targetUser = getUserById(db, id);
    if (!targetUser) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found' } });
      return;
    }
    adminAddPoints(db, id, amount, description ?? 'Admin adjustment');
    createAuditLog(db, {
      actorId: admin.userId,
      actorEmail: admin.email,
      action: 'points.adjust',
      targetType: 'user',
      targetId: id,
      metadata: {
        targetUserId: id,
        targetEmail: targetUser.email,
        adjustment: amount,
        reason: description ?? 'Admin adjustment',
      },
      ipAddress: getClientIp(req),
    });
    const updated = getAdminUserById(db, id);
    res.json({ user: updated });
  });

  // PATCH /api/admin/users/:id/admin
  router.patch('/users/:id/admin', (req: Request, res: Response) => {
    const admin = (req as Request & { odAdmin: AdminIdentity }).odAdmin;
    const id = req.params.id as string;
    const { isAdmin } = req.body as { isAdmin?: boolean };
    if (typeof isAdmin !== 'boolean') {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'isAdmin boolean is required' } });
      return;
    }
    const targetUser = getUserById(db, id);
    if (!targetUser) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found' } });
      return;
    }
    const ok = adminSetUserAdmin(db, id, isAdmin);
    if (!ok) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found' } });
      return;
    }
    createAuditLog(db, {
      actorId: admin.userId,
      actorEmail: admin.email,
      action: isAdmin ? 'admin.promote' : 'admin.demote',
      targetType: 'user',
      targetId: id,
      metadata: {
        targetUserId: id,
        targetEmail: targetUser.email,
      },
      ipAddress: getClientIp(req),
    });
    const user = getAdminUserById(db, id);
    res.json({ user });
  });

  // GET /api/admin/transactions
  router.get('/transactions', (req: Request, res: Response) => {
    const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? '50'), 10), 1), 200);
    const offset = Math.max(parseInt(String(req.query.offset ?? '0'), 10), 0);
    const userId = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const kind = req.query.kind === 'credit' || req.query.kind === 'debit' ? req.query.kind as 'credit' | 'debit' : undefined;
    const txOptions: { userId?: string; kind?: 'credit' | 'debit'; limit: number; offset: number } = { limit, offset };
    if (userId) txOptions.userId = userId;
    if (kind) txOptions.kind = kind;
    const result = listTransactions(db, txOptions);
    res.json({ transactions: result.transactions, total: result.total, limit, offset });
  });

  // GET /api/admin/stats
  router.get('/stats', (_req: Request, res: Response) => {
    const totalUsersRow = db.prepare(`SELECT COUNT(*) AS count FROM users`).get() as { count: number };
    const totalRechargeRow = db.prepare(
      `SELECT COALESCE(SUM(ABS(amount)), 0) AS total FROM point_transactions WHERE kind = 'recharge'`,
    ).get() as { total: number };
    const totalConsumptionRow = db.prepare(
      `SELECT COALESCE(SUM(ABS(amount)), 0) AS total FROM point_transactions WHERE kind = 'consume'`,
    ).get() as { total: number };
    const totalPointsRow = db.prepare(
      `SELECT COALESCE(SUM(points_balance), 0) AS total FROM users`,
    ).get() as { total: number };
    const recentRechargesRow = db.prepare(
      `SELECT COUNT(*) AS count FROM point_transactions WHERE kind = 'recharge' AND created_at > ?`,
    ).get(Date.now() - 30 * 24 * 60 * 60 * 1000) as unknown as { count: number };
    res.json({
      totalUsers: totalUsersRow.count,
      totalRecharge: totalRechargeRow.total,
      totalConsumption: totalConsumptionRow.total,
      totalPointsBalance: totalPointsRow.total,
      recentRecharges: recentRechargesRow.count,
    });
  });

  // GET /api/admin/payment-config
  router.get('/payment-config', (_req: Request, res: Response) => {
    const cfg = getPaymentConfig(db);
    if (!cfg) {
      res.json({
        alipayEnabled: false,
        wechatEnabled: false,
        hasAlipayKeys: false,
        hasWechatKeys: false,
      });
      return;
    }
    res.json({
      alipayAppId: cfg.alipayAppId ?? '',
      alipayEnabled: cfg.alipayEnabled,
      wechatMchId: cfg.wechatMchId ?? '',
      wechatAppId: cfg.wechatAppId ?? '',
      wechatEnabled: cfg.wechatEnabled,
      hasAlipayKeys: !!(cfg.alipayAppId && cfg.alipayPrivateKey && cfg.alipayPublicKey),
      hasWechatKeys: !!(cfg.wechatMchId && cfg.wechatApiKey && cfg.wechatAppId),
    });
  });

  // PUT /api/admin/payment-config
  router.put('/payment-config', (req: Request, res: Response) => {
    const admin = (req as Request & { odAdmin: AdminIdentity }).odAdmin;
    const body = req.body as Record<string, unknown>;
    const oldConfig = getPaymentConfig(db);
    const keepOrValue = (value: unknown): string | undefined => {
      if (typeof value !== 'string') return undefined;
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : undefined;
    };

    const updates: Record<string, { oldValue: unknown; newValue: unknown }> = {};

    const newAlipayEnabled = typeof body.alipayEnabled === 'boolean' ? body.alipayEnabled : null;
    if (newAlipayEnabled !== null && oldConfig?.alipayEnabled !== newAlipayEnabled) {
      updates.alipayEnabled = { oldValue: oldConfig?.alipayEnabled ?? false, newValue: newAlipayEnabled };
    }

    const newWechatEnabled = typeof body.wechatEnabled === 'boolean' ? body.wechatEnabled : null;
    if (newWechatEnabled !== null && oldConfig?.wechatEnabled !== newWechatEnabled) {
      updates.wechatEnabled = { oldValue: oldConfig?.wechatEnabled ?? false, newValue: newWechatEnabled };
    }

    upsertPaymentConfig(db, {
      alipayAppId: keepOrValue(body.alipayAppId),
      alipayPrivateKey: keepOrValue(body.alipayPrivateKey),
      alipayPublicKey: keepOrValue(body.alipayPublicKey),
      alipayEnabled: typeof body.alipayEnabled === 'boolean' ? body.alipayEnabled : null!,
      wechatMchId: keepOrValue(body.wechatMchId),
      wechatApiKey: keepOrValue(body.wechatApiKey),
      wechatAppId: keepOrValue(body.wechatAppId),
      wechatEnabled: typeof body.wechatEnabled === 'boolean' ? body.wechatEnabled : null!,
    });

    if (Object.keys(updates).length > 0) {
      createAuditLog(db, {
        actorId: admin.userId,
        actorEmail: admin.email,
        action: 'payment.config.update',
        targetType: 'payment',
        metadata: updates,
        ipAddress: getClientIp(req),
      });
    }

    res.json({ ok: true });
  });

  // GET /api/admin/card-keys
  router.get('/card-keys', (req: Request, res: Response) => {
    const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? '20'), 10), 1), 100);
    const offset = Math.max(parseInt(String(req.query.offset ?? '0'), 10), 0);
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const usedParam = req.query.used;
    const used = usedParam === 'true' ? true : usedParam === 'false' ? false : undefined;
    const opts: { used?: boolean; search: string; limit: number; offset: number } = { search, limit, offset };
    if (used !== undefined) opts.used = used;
    const result = listAdminCardKeys(db, opts);
    res.json(result);
  });

  // POST /api/admin/card-keys
  router.post('/card-keys', (req: Request, res: Response) => {
    const admin = (req as Request & { odAdmin: AdminIdentity }).odAdmin;
    const { points } = req.body as { points?: number };
    if (!points || points <= 0) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Valid points amount is required' } });
      return;
    }
    const result = createCardKey(db, points);
    createAuditLog(db, {
      actorId: admin.userId,
      actorEmail: admin.email,
      action: 'cardkey.create',
      targetType: 'cardkey',
      metadata: {
        cardKey: result.cardKey.slice(0, 4) + '****' + result.cardKey.slice(-4),
        points: result.points,
        createdBy: admin.email,
      },
      ipAddress: getClientIp(req),
    });
    res.status(201).json(result);
  });

  // DELETE /api/admin/card-keys/:id
  router.delete('/card-keys/:id', (req: Request, res: Response) => {
    const admin = (req as Request & { odAdmin: AdminIdentity }).odAdmin;
    const cardId: string = req.params.id ?? '';

    // Get card key info before deleting
    const cardRow = db.prepare(`SELECT card_key AS cardKey FROM card_keys WHERE id = ?`).get(cardId) as { cardKey: string } | undefined;

    const ok = deleteCardKey(db, cardId);
    if (!ok) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Card key not found' } });
      return;
    }

    if (cardRow) {
      createAuditLog(db, {
        actorId: admin.userId,
        actorEmail: admin.email,
        action: 'cardkey.revoke',
        targetType: 'cardkey',
        targetId: cardId,
        metadata: {
          cardKey: cardRow.cardKey.slice(0, 4) + '****' + cardRow.cardKey.slice(-4),
          revokedBy: admin.email,
        },
        ipAddress: getClientIp(req),
      });
    }

    res.json({ ok: true });
  });

  // GET /api/admin/recharge-orders
  router.get('/recharge-orders', (req: Request, res: Response) => {
    const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? '20'), 10), 1), 100);
    const offset = Math.max(parseInt(String(req.query.offset ?? '0'), 10), 0);
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const userId = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const opts: { status?: string; userId?: string; limit: number; offset: number } = { limit, offset };
    if (status !== undefined) opts.status = status;
    if (userId !== undefined) opts.userId = userId;
    const result = listAdminRechargeOrders(db, opts);
    res.json({ ...result, limit, offset });
  });

  // GET /api/admin/ai-config
  router.get('/ai-config', (_req: Request, res: Response) => {
    const cfg = getAiConfig(db);
    if (!cfg) {
      res.json({
        provider: 'openai',
        baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
        apiKeyConfigured: false,
        apiKeyTail: '',
        model: 'qwen-plus',
        costPerCall: 1,
        enabled: false,
      });
      return;
    }
    res.json({
      provider: cfg.provider,
      baseUrl: cfg.baseUrl ?? 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      apiKeyConfigured: Boolean(cfg.apiKey),
      apiKeyTail: cfg.apiKey?.slice(-4) ?? '',
      model: cfg.model,
      costPerCall: cfg.costPerCall,
      enabled: cfg.enabled,
    });
  });

  // PUT /api/admin/ai-config
  router.put('/ai-config', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const validProviders = ['openai', 'anthropic', 'azure', 'google', 'ollama'];
    const patch: Parameters<typeof upsertAiConfig>[1] = {};
    if (typeof body.provider === 'string' && validProviders.includes(body.provider)) {
      patch.provider = body.provider as 'openai' | 'anthropic' | 'azure' | 'google' | 'ollama';
    }
    if (typeof body.baseUrl === 'string') patch.baseUrl = body.baseUrl.trim() || null;
    if (typeof body.model === 'string') patch.model = body.model.trim() || 'qwen-plus';
    if (typeof body.costPerCall === 'number' && body.costPerCall > 0) patch.costPerCall = body.costPerCall;
    if (typeof body.enabled === 'boolean') patch.enabled = body.enabled;
    if (body.clearApiKey === true) {
      patch.apiKey = null;
    } else if (typeof body.apiKey === 'string' && body.apiKey.trim()) {
      patch.apiKey = body.apiKey.trim();
    }
    upsertAiConfig(db, patch);
    res.json({ ok: true });
  });

  return router;
}
