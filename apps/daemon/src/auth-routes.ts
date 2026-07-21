import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import { checkRateLimit, getClientIp, sendRateLimitResponse } from './rate-limit.js';
import {
  countUserReferrals,
  listPointTransactions,
  listUserReferrals,
  deductPoints,
  refundPoints,
  createRechargeOrder,
  redeemCardKey,
  getPaymentConfig,
  getPointPackage,
  markOrderAndCreditPoints,
  getRechargeOrderById,
  updateRechargeOrderStatus,
  listEnabledPointPackages,
  getAppConfig,
} from './db.js';
import {
  createAlipayTrade,
  createWechatPayTrade,
  PaymentGatewayError,
  parseWechatXml,
  verifyAlipayNotify,
  verifyWechatNotify,
} from './payments.js';
import {
  register,
  login,
  logout,
  logoutByUserId,
  requestPasswordReset,
  resetPassword,
  verifyEmail,
  resendEmailVerification,
  updateProfile,
  getProfile,
  changePassword,
  buildVerificationEmail,
  buildResetEmail,
  hashToken,
  validateSession,
  getSessionUser,
  AuthError,
} from './auth.js';

const AUTH_HEADER = 'authorization';
const BEARER_PREFIX = 'Bearer ';
const AUTH_COOKIE = 'od:auth:token';
const PAYMENT_NOTIFY_URL = 'https://taolong.com/api/points/recharge/notify';

function paymentError(message: string, code = 'PAYMENT_UNAVAILABLE'): { code: string; message: string } {
  return { code, message };
}

function isPaymentGatewayError(err: unknown): err is PaymentGatewayError {
  if (err instanceof PaymentGatewayError) return true;
  if (!err || typeof err !== 'object') return false;
  const maybe = err as { name?: unknown; provider?: unknown; gateway?: unknown };
  return maybe.name === 'PaymentGatewayError'
    && (maybe.provider === 'alipay' || maybe.provider === 'wechat')
    && !!maybe.gateway
    && typeof maybe.gateway === 'object';
}

function paymentCreateError(err: unknown): { code: string; message: string } {
  if (isPaymentGatewayError(err)) {
    if (err.provider === 'alipay' && err.gateway.sub_code === 'ACQ.ACCESS_FORBIDDEN') {
      return paymentError(
        '支付宝当面付/接口权限未开通或未授权，请联系管理员处理。',
        'ALIPAY_ACCESS_FORBIDDEN',
      );
    }
    if (err.provider === 'wechat' && err.gateway.err_code === 'NOAUTH') {
      return paymentError(
        '微信商户收款功能受限，请联系管理员处理。',
        'WECHAT_NOAUTH',
      );
    }
  }
  return paymentError('支付平台下单失败，请稍后重试或联系客服。', 'PAYMENT_CREATE_FAILED');
}

function normalizeBodyRecord(body: unknown): Record<string, string> {
  if (!body || typeof body !== 'object') return {};
  const record: Record<string, string> = {};
  for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
    if (value === undefined || value === null) continue;
    record[key] = String(value);
  }
  return record;
}

function amountsMatch(expectedFen: number, actual: string | undefined): boolean {
  if (!actual) return false;
  const actualFen = Math.round(Number(actual) * 100);
  return Number.isFinite(actualFen) && actualFen === expectedFen;
}

function wechatNotifyXml(returnCode: 'SUCCESS' | 'FAIL', message?: string): string {
  const msg = message ? `<return_msg><![CDATA[${message}]]></return_msg>` : '';
  return `<xml><return_code><![CDATA[${returnCode}]]></return_code>${msg}</xml>`;
}

function logWechatNotify(
  level: 'info' | 'warn',
  detail: {
    orderId?: string;
    status?: string;
    returnCode?: string;
    resultCode?: string;
    amount?: string;
    signatureValid?: boolean;
    appidValid?: boolean;
    mchValid?: boolean;
    amountValid?: boolean;
    credited?: boolean;
    reason?: string;
  },
): void {
  const entry = {
    orderId: detail.orderId ?? '',
    status: detail.status ?? '',
    returnCode: detail.returnCode ?? '',
    resultCode: detail.resultCode ?? '',
    amount: detail.amount ?? '',
    signatureValid: detail.signatureValid,
    appidValid: detail.appidValid,
    mchValid: detail.mchValid,
    amountValid: detail.amountValid,
    credited: detail.credited,
    reason: detail.reason,
  };
  const logger = level === 'warn' ? console.warn : console.info;
  logger('[points/recharge/notify/wechat]', entry);
}

function qrImageUrl(payload: string): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(payload)}`;
}

interface RefundRequestBody {
  amount: number;
  reason?: string;
  description?: string;
  metadata?: unknown;
  refTxId?: string;
}

interface RefundResponseBody {
  refunded: number;
  balance: number;
  txId: string;
}

function extractCookieToken(req: Request): string | null {
  const rawCookie = req.headers.cookie;
  const cookieHeader = Array.isArray(rawCookie) ? rawCookie.join(';') : rawCookie;
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex <= 0) continue;

    const name = trimmed.slice(0, separatorIndex);
    if (name !== AUTH_COOKIE) continue;

    const value = trimmed.slice(separatorIndex + 1);
    if (!value) return null;

    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }

  return null;
}

function extractToken(req: Request): string | null {
  const rawHeader = req.headers[AUTH_HEADER] ?? req.headers.Authorization;
  const header = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  if (header?.startsWith(BEARER_PREFIX)) {
    return header.slice(BEARER_PREFIX.length).trim();
  }

  return extractCookieToken(req);
}

export function getTokenFromRequest(req: Request): string | null {
  return extractToken(req);
}

export function getTokenHash(req: Request): string | null {
  const token = extractToken(req);
  if (!token) return null;
  return hashToken(token);
}

export interface AuthContext {
  userId: string;
  email: string;
}

export function getAuthContext(req: Request): AuthContext | null {
  const user = (req as Request & { odUser?: AuthContext }).odUser;
  if (user) return user;

  const token = extractToken(req);
  if (!token) return null;
  const sessionUser = getSessionUser(token);
  if (!sessionUser) return null;

  const ctx = { userId: sessionUser.id, email: sessionUser.email };
  (req as Request & { odUser?: AuthContext }).odUser = ctx;
  return ctx;
}

export function requireAuth(
  req: Request,
  res: Response,
): asserts req is Request & { odUser: AuthContext } {
  const user = getAuthContext(req);
  if (!user) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }
  (req as Request & { odUser: AuthContext }).odUser = user;
}

export function buildAuthRouter(db: SqliteDb, emailConfig?: {
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
  smtpFrom?: string;
  baseUrl?: string;
}): ReturnType<typeof express.Router> {
  const router = express.Router();

  // POST /api/auth/register
  router.post('/register', async (req: Request, res: Response) => {
    // Rate limit: 3 requests per hour per IP
    const ip = getClientIp(req);
    const rlKey = `${ip}:register`;
    const rl = checkRateLimit(rlKey, { windowMs: 60 * 60 * 1000, maxRequests: 3 });
    if (!rl.allowed) {
      sendRateLimitResponse(res, rl.resetAt, 3);
      return;
    }

    try {
      const { email, password, displayName, inviteCode } = req.body as {
        email?: string;
        password?: string;
        displayName?: string;
        inviteCode?: string;
      };
      if (!email || !password) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Email and password are required' } });
        return;
      }
      const registerData: Parameters<typeof register>[0] = { email, password };
      if (displayName !== undefined) registerData.displayName = displayName;
      if (inviteCode !== undefined) registerData.inviteCode = inviteCode;
      const result = await register(registerData, db);

      // Send verification email if SMTP is configured
      if (emailConfig?.smtpHost && emailConfig?.baseUrl) {
        const emailContent = buildVerificationEmail(emailConfig.baseUrl, result.verificationToken, email);
        sendEmail(emailConfig, email, emailContent).catch(console.error);
      }

      res.status(201).json({
        user: result.user,
        message: emailConfig?.smtpHost
          ? '注册成功，请查收验证邮件并完成邮箱验证。'
          : '注册成功。',
      });
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
      } else {
        console.error('[auth/register]', err);
        res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Registration failed' } });
      }
    }
  });

  // POST /api/auth/login
  router.post('/login', async (req: Request, res: Response) => {
    // Rate limit: 5 requests per 15 minutes per IP
    const ip = getClientIp(req);
    const rlKey = `${ip}:login`;
    const rl = checkRateLimit(rlKey, { windowMs: 15 * 60 * 1000, maxRequests: 5 });
    if (!rl.allowed) {
      sendRateLimitResponse(res, rl.resetAt, 5);
      return;
    }

    try {
      const { email, password } = req.body as { email?: string; password?: string };
      if (!email || !password) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Email and password are required' } });
        return;
      }
      const userAgent = req.headers['user-agent'] ?? undefined;
      const ipAddress = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim()
        ?? req.socket.remoteAddress ?? undefined;
      const loginOptions: Parameters<typeof login>[2] = {};
      if (userAgent !== undefined) loginOptions.userAgent = userAgent;
      if (ipAddress !== undefined) loginOptions.ipAddress = ipAddress;
      const result = await login({ email, password }, db, loginOptions);
      res.json({
        user: result.user,
        token: result.token,
        expiresAt: result.expiresAt,
      });
    } catch (err) {
      if (err instanceof AuthError) {
        // Log failed login attempts
        const loginIpAddress = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim()
          ?? req.socket.remoteAddress ?? null;
        try {
          const { createAuditLog } = require('./db.js');
          createAuditLog(db, {
            actorId: 'unknown',
            actorEmail: (req.body as { email?: string }).email ?? 'unknown',
            action: 'auth.login.failed',
            targetType: 'auth',
            metadata: {
              reason: err.code || 'UNKNOWN',
              message: err.message,
              userAgent: req.headers['user-agent'] ?? null,
            },
            ipAddress: loginIpAddress,
          });
        } catch { /* ignore audit errors */ }
        res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
      } else {
        console.error('[auth/login]', err);
        res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Login failed' } });
      }
    }
  });

  // POST /api/auth/logout
  router.post('/logout', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (user) {
      logoutByUserId(user.userId, db);
    }
    res.json({ ok: true });
  });

  // GET /api/auth/me
  router.get('/me', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Not authenticated' } });
      return;
    }
    const profile = getProfile(user.userId, db);
    if (!profile) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found' } });
      return;
    }
    res.json({ user: profile });
  });

  // PATCH /api/auth/profile
  router.patch('/profile', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    try {
      const { displayName, avatarUrl } = req.body as {
        displayName?: string | null;
        avatarUrl?: string | null;
      };
      const patch: Parameters<typeof updateProfile>[1] = {};
      if (displayName !== undefined) patch.displayName = displayName;
      if (avatarUrl !== undefined) patch.avatarUrl = avatarUrl;
      const updated = updateProfile(user.userId, patch, db);
      res.json({ user: updated });
    } catch (err) {
      console.error('[auth/profile]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update profile' } });
    }
  });

  // GET /api/auth/referrals
  router.get('/referrals', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const profile = getProfile(user.userId, db);
    if (!profile) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found' } });
      return;
    }
    const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? '100'), 10), 1), 100);
    const offset = Math.max(parseInt(String(req.query.offset ?? '0'), 10), 0);
    res.json({
      inviteCode: profile.inviteCode,
      inviteCount: countUserReferrals(db, user.userId),
      referrals: listUserReferrals(db, user.userId, limit, offset),
    });
  });

  // POST /api/auth/verify-email
  router.post('/verify-email', (req: Request, res: Response) => {
    // Rate limit: 5 requests per hour per IP
    const ip = getClientIp(req);
    const rlKey = `${ip}:verify-email`;
    const rl = checkRateLimit(rlKey, { windowMs: 60 * 60 * 1000, maxRequests: 5 });
    if (!rl.allowed) {
      sendRateLimitResponse(res, rl.resetAt, 5);
      return;
    }

    try {
      const { token, createSession } = req.body as { token?: string; createSession?: boolean };
      if (!token) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: '验证链接缺少必要参数，请重新打开邮件中的完整链接。' } });
        return;
      }
      const userAgent = req.headers['user-agent'] ?? undefined;
      const ipAddress = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim()
        ?? req.socket.remoteAddress ?? undefined;
      const result = verifyEmail(token, db, { userAgent, ipAddress, createSession });
      const resp: Record<string, unknown> = { user: result.user, message: '邮箱验证成功' };
      if (result.token && result.expiresAt) {
        resp.token = result.token;
        resp.expiresAt = result.expiresAt;
      }
      res.json(resp);
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
      } else {
        console.error('[auth/verify-email]', err);
        res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: '邮箱验证失败，请稍后重试。' } });
      }
    }
  });

  // POST /api/auth/resend-verification
  router.post('/resend-verification', async (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: '请登录后重新发送验证邮件。' } });
      return;
    }

    const rl = checkRateLimit(`${user.userId}:resend-verification`, { windowMs: 60 * 60 * 1000, maxRequests: 3 });
    if (!rl.allowed) {
      sendRateLimitResponse(res, rl.resetAt, 3);
      return;
    }
    if (!emailConfig?.smtpHost || !emailConfig.baseUrl) {
      res.status(503).json({ error: { code: 'EMAIL_UNAVAILABLE', message: '验证邮件服务暂不可用，请稍后重试或联系客服。' } });
      return;
    }

    try {
      const result = resendEmailVerification(user.userId, db);
      const emailContent = buildVerificationEmail(emailConfig.baseUrl, result.verificationToken, user.email);
      await sendEmail(emailConfig, user.email, emailContent);
      res.json({ message: '验证邮件已重新发送，请查收邮箱。', expiresAt: result.expiresAt });
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
      } else {
        console.error('[auth/resend-verification]', err);
        res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: '验证邮件发送失败，请稍后重试。' } });
      }
    }
  });

  // POST /api/auth/request-reset
  router.post('/request-reset', (req: Request, res: Response) => {
    // Rate limit: 3 requests per hour per IP
    const ip = getClientIp(req);
    const rlKey = `${ip}:request-reset`;
    const rl = checkRateLimit(rlKey, { windowMs: 60 * 60 * 1000, maxRequests: 3 });
    if (!rl.allowed) {
      sendRateLimitResponse(res, rl.resetAt, 3);
      return;
    }

    try {
      const { email } = req.body as { email?: string };
      if (!email) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Email is required' } });
        return;
      }
      const result = requestPasswordReset({ email }, db);
      if (result && emailConfig?.smtpHost && emailConfig?.baseUrl) {
        const emailContent = buildResetEmail(emailConfig.baseUrl, result.token, email);
        sendEmail(emailConfig, email, emailContent).catch(console.error);
      }
      // Always return 200 to prevent email enumeration
      res.json({ message: 'If the email exists, a reset link has been sent.' });
    } catch (err) {
      console.error('[auth/request-reset]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Request failed' } });
    }
  });

  // POST /api/auth/reset-password
  router.post('/reset-password', async (req: Request, res: Response) => {
    try {
      const { token, password } = req.body as { token?: string; password?: string };
      if (!token || !password) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Token and new password are required' } });
        return;
      }
      const user = await resetPassword(token, password, db);
      res.json({ user, message: 'Password reset successfully' });
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
      } else {
        console.error('[auth/reset-password]', err);
        res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Password reset failed' } });
      }
    }
  });

  // POST /api/auth/change-password
  router.post('/change-password', async (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    try {
      const { currentPassword, newPassword } = req.body as {
        currentPassword?: string;
        newPassword?: string;
      };
      if (!currentPassword || !newPassword) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Current password and new password are required' } });
        return;
      }
      await changePassword(user.userId, currentPassword, newPassword, db);
      res.json({ message: 'Password changed successfully' });
    } catch (err) {
      if (err instanceof AuthError) {
        res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
      } else {
        console.error('[auth/change-password]', err);
        res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to change password' } });
      }
    }
  });

  return router;
}

// ---------- points routes ----------

export function buildPointsRouter(db: SqliteDb): ReturnType<typeof express.Router> {
  const router = express.Router();

  // GET /api/points/balance
  router.get('/balance', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const profile = getProfile(user.userId, db);
    if (!profile) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found' } });
      return;
    }
    res.json({ balance: profile.pointsBalance });
  });

  // GET /api/points/transactions
  router.get('/transactions', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? '50'), 10), 1), 100);
    const offset = Math.max(parseInt(String(req.query.offset ?? '0'), 10), 0);
    const transactions = listPointTransactions(db, user.userId, limit, offset);
    res.json({ transactions });
  });

  // POST /api/points/deduct (internal use — for service-layer calls)
  router.post('/deduct', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    try {
      const { amount, description, metadata } = req.body as {
        amount?: number;
        description?: string;
        metadata?: Record<string, unknown>;
      };
      if (!amount || amount <= 0) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid amount' } });
        return;
      }
      const ok = deductPoints(db, user.userId, amount, description ?? 'Points deduction', metadata);
      if (!ok) {
        res.status(402).json({ error: { code: 'INSUFFICIENT_POINTS', message: 'Insufficient points balance' } });
        return;
      }
      const profile = getProfile(user.userId, db);
      res.json({ deducted: amount, balance: profile?.pointsBalance ?? 0 });
    } catch (err) {
      console.error('[points/deduct]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Deduction failed' } });
    }
  });

  // POST /api/points/refund — user-initiated refund (e.g. failed export / media task)
  router.post('/refund', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    try {
      const body = req.body as Partial<RefundRequestBody>;
      const amount = typeof body.amount === 'number' ? body.amount : 0;
      if (amount <= 0) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'amount must be positive' } });
        return;
      }
      const refTxId = typeof body.refTxId === 'string' ? body.refTxId.trim() : '';
      const consumed = refTxId
        ? db.prepare(
          `SELECT id FROM point_transactions
             WHERE id = ? AND user_id = ? AND kind = 'consume' AND amount = ?`,
        ).get(refTxId, user.userId, -amount)
        : undefined;
      if (!consumed) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'refTxId must reference this user\'s consumed amount' } });
        return;
      }
      const result = refundPoints(db, user.userId, amount, body.reason ?? 'manual_admin', {
        refTxId,
        callerDescription: body.description,
        callerMetadata: body.metadata,
      });
      const resp: RefundResponseBody = {
        refunded: amount,
        balance: result.balance,
        txId: result.txId,
      };
      res.json(resp);
    } catch (err) {
      console.error('[points/refund]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Refund failed' } });
    }
  });

  // GET /api/points/packages — list enabled point packages
  router.get('/packages', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const pkgs = listEnabledPointPackages(db).map((p) => ({
      id: p.id,
      points: p.points,
      bonusPoints: p.bonus_points,
      priceCny: p.price_cny,
      enabled: p.enabled === 1,
      sortOrder: p.sort_order,
    }));
    const rate = Number(getAppConfig(db, 'points_per_cny') ?? 100);
    res.json({ packages: pkgs, currency: 'CNY', pointsPerCny: rate });
  });

  // POST /api/points/recharge/order — create a recharge order
  router.post('/recharge/order', async (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    // Rate limit: 10 requests per hour per user
    const rlKey = `user:${user.userId}:recharge-order`;
    const rl = checkRateLimit(rlKey, { windowMs: 60 * 60 * 1000, maxRequests: 10 });
    if (!rl.allowed) {
      sendRateLimitResponse(res, rl.resetAt, 10);
      return;
    }

    try {
      const { packageId, paymentMethod } = req.body as {
        packageId?: string;
        paymentMethod?: 'alipay' | 'wechat';
      };
      if (!packageId) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'packageId is required' } });
        return;
      }
      if (!['alipay', 'wechat'].includes(paymentMethod ?? '')) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid payment method' } });
        return;
      }
      const pointPackage = getPointPackage(db, packageId);
      if (!pointPackage || pointPackage.enabled !== 1) {
        res.status(400).json({ error: { code: 'PACKAGE_NOT_FOUND', message: `Point package not found or disabled: ${packageId}` } });
        return;
      }
      const cfg = getPaymentConfig(db);
      if (paymentMethod === 'alipay' && (!cfg?.alipayEnabled || !cfg.alipayAppId || !cfg.alipayPrivateKey || !cfg.alipayPublicKey)) {
        res.status(503).json({ error: paymentError('支付宝支付通道尚未配置，请稍后再试或联系客服。') });
        return;
      }
      if (paymentMethod === 'wechat' && (!cfg?.wechatEnabled || !cfg.wechatMchId || !cfg.wechatApiKey || !cfg.wechatAppId)) {
        res.status(503).json({ error: paymentError('微信支付通道尚未配置，请稍后再试或联系客服。') });
        return;
      }

      let orderResult: { orderId: string; points: number; bonusPoints: number; priceCny: number };
      try {
        orderResult = createRechargeOrder(db, user.userId, packageId, paymentMethod!);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        res.status(400).json({ error: { code: 'PACKAGE_NOT_FOUND', message: msg } });
        return;
      }
      const { orderId, points, bonusPoints, priceCny } = orderResult;
      const totalAmountCny = priceCny / 100;
      const notifyUrl = PAYMENT_NOTIFY_URL;

      let qrData: { qrCode?: string; codeUrl?: string; qrImageUrl?: string; prepayId?: string } = {};
      try {
        if (paymentMethod === 'alipay') {
          const result = await createAlipayTrade(
            orderId,
            totalAmountCny,
            `积分充值 ${points}积分`,
            cfg,
            notifyUrl,
          );
          qrData = { qrCode: result.qrCode, qrImageUrl: qrImageUrl(result.qrCode) };
          updateRechargeOrderStatus(db, orderId, 'pending', qrData.qrImageUrl);
        } else if (paymentMethod === 'wechat') {
          const result = await createWechatPayTrade(
            orderId,
            priceCny,
            `积分充值 ${points}积分`,
            cfg,
            notifyUrl,
          );
          qrData = { codeUrl: result.codeUrl, qrImageUrl: qrImageUrl(result.codeUrl), prepayId: result.prepayId };
          updateRechargeOrderStatus(db, orderId, 'pending', qrData.qrImageUrl);
        }
      } catch (payErr) {
        console.error('[points/recharge/payment]', payErr);
        updateRechargeOrderStatus(db, orderId, 'failed');
        res.status(502).json({
          error: paymentCreateError(payErr),
          orderId,
        });
        return;
      }
      res.status(201).json({
        orderId,
        points,
        bonusPoints,
        priceCny,
        ...qrData,
      });
    } catch (err) {
      console.error('[points/recharge/order]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create order' } });
    }
  });

  // GET /api/points/recharge/qr — get QR code URL for an order
  router.get('/recharge/qr', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const { orderId } = req.query as { orderId?: string };
    if (!orderId) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'orderId is required' } });
      return;
    }
    const order = getRechargeOrderById(db, orderId) as { userId?: string; status?: string; qrCodeUrl?: string | null } | undefined;
    if (!order || order.userId !== user.userId) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Order not found' } });
      return;
    }
    res.json({ orderId, status: order.status, qrCodeUrl: order.qrCodeUrl ?? null });
  });

  // GET /api/points/recharge/qr-image — same-origin QR image proxy.
  // Browsers in some networks fail to load the third-party QR image host
  // directly, so serve the generated image through this authenticated API.
  router.get('/recharge/qr-image', async (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const { orderId } = req.query as { orderId?: string };
    if (!orderId) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'orderId is required' } });
      return;
    }
    const order = getRechargeOrderById(db, orderId) as { userId?: string; qrCodeUrl?: string | null } | undefined;
    if (!order || order.userId !== user.userId) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Order not found' } });
      return;
    }
    const qrCodeUrl = order.qrCodeUrl ?? '';
    if (!qrCodeUrl.startsWith('https://api.qrserver.com/v1/create-qr-code/')) {
      res.status(404).json({ error: { code: 'QR_NOT_FOUND', message: 'QR image not found' } });
      return;
    }
    try {
      const upstream = await fetch(qrCodeUrl);
      if (!upstream.ok) {
        res.status(502).json({ error: { code: 'QR_IMAGE_FAILED', message: 'QR image failed to load' } });
        return;
      }
      const contentType = upstream.headers.get('content-type') ?? 'image/png';
      const bytes = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'no-store');
      res.send(bytes);
    } catch (err) {
      console.error('[points/recharge/qr-image]', err);
      res.status(502).json({ error: { code: 'QR_IMAGE_FAILED', message: 'QR image failed to load' } });
    }
  });

  // POST /api/points/recharge/notify — payment platform callback
  router.post('/recharge/notify', async (req: Request, res: Response) => {
    try {
      const body = req.body;
      const isWechat = typeof body === 'string' && body.includes('<xml');
      const cfg = getPaymentConfig(db);

      if (isWechat) {
        if (!cfg?.wechatEnabled || !cfg.wechatApiKey || !cfg.wechatMchId || !cfg.wechatAppId) {
          logWechatNotify('warn', { reason: 'wechat not configured' });
          res.status(200).type('text/plain').send(wechatNotifyXml('FAIL', 'wechat not configured'));
          return;
        }
        const params = parseWechatXml(body as string);
        const returnCode = params.return_code ?? '';
        const resultCode = params.result_code ?? '';
        const outTradeNo = params.out_trade_no ?? '';
        const amount = params.total_fee ?? '';
        if (!returnCode || !resultCode || !outTradeNo) {
          logWechatNotify('warn', {
            orderId: outTradeNo,
            returnCode,
            resultCode,
            amount,
            reason: 'missing required fields',
          });
          res.status(200).type('text/plain').send(wechatNotifyXml('FAIL', 'missing required fields'));
          return;
        }
        if (returnCode !== 'SUCCESS' || resultCode !== 'SUCCESS') {
          logWechatNotify('warn', {
            orderId: outTradeNo,
            returnCode,
            resultCode,
            amount,
            reason: 'payment not successful',
          });
          res.status(200).type('text/plain').send(wechatNotifyXml('FAIL', 'payment not successful'));
          return;
        }
        const order = getRechargeOrderById(db, outTradeNo) as { status?: string; price_cny?: number } | undefined;
        const signatureValid = verifyWechatNotify(params, cfg.wechatApiKey);
        const appidValid = params.appid === cfg.wechatAppId;
        const mchValid = params.mch_id === cfg.wechatMchId;
        const amountValid = !!order && String(order.price_cny ?? '') === String(amount);
        if (!order || !signatureValid || !appidValid || !mchValid || !amountValid) {
          logWechatNotify('warn', {
            orderId: outTradeNo,
            status: order?.status,
            returnCode,
            resultCode,
            amount,
            signatureValid,
            appidValid,
            mchValid,
            amountValid,
            reason: !order ? 'order not found' : 'verification failed',
          });
          res.status(200).type('text/plain').send(wechatNotifyXml('FAIL', !order ? 'order not found' : 'verification failed'));
          return;
        }
        let credited = false;
        if (order.status !== 'paid') {
          const transactionId = params.transaction_id;
          markOrderAndCreditPoints(db, outTradeNo, transactionId || undefined);
          credited = true;
        }
        logWechatNotify('info', {
          orderId: outTradeNo,
          status: order.status,
          returnCode,
          resultCode,
          amount,
          signatureValid,
          appidValid,
          mchValid,
          amountValid,
          credited,
        });
        res.status(200).type('text/plain').send(wechatNotifyXml('SUCCESS'));
        return;
      }

      if (typeof body === 'object' && body !== null) {
        const obj = normalizeBodyRecord(body);
        if (obj.sign !== undefined || obj.trade_status !== undefined) {
          if (!cfg?.alipayEnabled || !cfg.alipayPublicKey || !cfg.alipayAppId) {
            res.status(200).type('text/plain').send('fail');
            return;
          }
          const orderId = obj.out_trade_no ?? '';
          const tradeStatus = obj.trade_status ?? '';
          const order = orderId ? getRechargeOrderById(db, orderId) as { status?: string; price_cny?: number } | undefined : undefined;
          const valid = order
            && obj.app_id === cfg.alipayAppId
            && amountsMatch(Number(order.price_cny ?? 0), obj.total_amount)
            && verifyAlipayNotify(obj, cfg.alipayPublicKey);
          if (!valid) {
            res.status(200).type('text/plain').send('fail');
            return;
          }
          if (orderId && (tradeStatus === 'TRADE_SUCCESS' || tradeStatus === 'TRADE_FINISHED')) {
            if (order && order.status !== 'paid') {
              markOrderAndCreditPoints(db, orderId, obj.trade_no || undefined);
            }
          }
          res.status(200).type('text/plain').send('success');
          return;
        }
      }

      res.status(200).type('text/plain').send('ignored');
    } catch (err) {
      console.error('[points/recharge/notify]', err);
      res.status(500).type('text/plain').send('fail');
    }
  });

  // POST /api/points/redeem — redeem a card key
  router.post('/redeem', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    // Rate limit: 5 requests per hour per user
    const rlKey = `user:${user.userId}:redeem`;
    const rl = checkRateLimit(rlKey, { windowMs: 60 * 60 * 1000, maxRequests: 5 });
    if (!rl.allowed) {
      sendRateLimitResponse(res, rl.resetAt, 5);
      return;
    }

    try {
      const { cardKey } = req.body as { cardKey?: string };
      if (!cardKey || cardKey.trim() === '') {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Card key is required' } });
        return;
      }
      const result = redeemCardKey(db, user.userId, cardKey.trim());
      res.json({ message: 'Redeemed successfully', points: result.points });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to redeem card key';
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: msg } });
    }
  });

  return router;
}

// ---------- SMTP helper ----------

interface EmailConfig {
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
  smtpFrom?: string;
  baseUrl?: string;
}

interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

// nodemailer is optional; dynamic import is guarded by sendEmail
async function sendEmail(config: EmailConfig, to: string, content: EmailContent): Promise<void> {
  if (!config.smtpHost) return;
  try {
    // Use __dirname-relative path so nodemailer resolves from this file's location
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore nodemailer is installed at the daemon root level
    const nodemailer = await import('../node_modules/nodemailer/lib/nodemailer.js');
    const transporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort ?? 587,
      secure: (config.smtpPort ?? 587) === 465,
      auth: config.smtpUser ? {
        user: config.smtpUser,
        pass: config.smtpPass,
      } : undefined,
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (transporter as any).sendMail({
      from: config.smtpFrom ?? 'noreply@ai.taolong.com',
      to,
      subject: content.subject,
      text: content.text,
      html: content.html,
    });
  } catch (err) {
    console.error('[auth/email] Delivery failed', err);
    throw err;
  }
}
