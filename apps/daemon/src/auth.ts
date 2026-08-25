import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { SqliteDb } from './db.js';
import {
  createUser,
  createSession,
  createUserReferral,
  deleteSession,
  deleteAllUserSessions,
  deleteExpiredSessions,
  getSessionByTokenHash,
  getUserByEmail,
  getUserById,
  getUserByInviteCode,
  getUserByVerificationToken,
  getUserByResetToken,
  toPublicUser,
  updateUserPassword,
  updateUserProfile,
  verifyUserEmail,
  setUserVerificationToken,
  setUserResetToken,
  getDb,
  type PublicUser,
  touchSession,
} from './db.js';

// ---------- constants ----------

const TOKEN_BYTES = 32;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour
const VERIFICATION_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

function promisifiedScrypt(password: string, salt: string, keylen: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = await promisifiedScrypt(password, salt, 64);
  return `${salt}:${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  try {
    const derivedKey = await promisifiedScrypt(password, salt, 64);
    return timingSafeEqual(derivedKey, Buffer.from(key, 'hex'));
  } catch {
    return false;
  }
}

export function generateToken(): string {
  return randomBytes(TOKEN_BYTES).toString('hex');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function generateSessionToken(): { token: string; hash: string } {
  const token = generateToken();
  return { token, hash: hashToken(token) };
}

// ---------- auth errors ----------

export class AuthError extends Error {
  constructor(
    message: string,
    public code: 'INVALID_CREDENTIALS' | 'EMAIL_EXISTS' | 'EMAIL_NOT_FOUND' | 'EMAIL_NOT_VERIFIED' |
               'INVALID_TOKEN' | 'TOKEN_EXPIRED' | 'RATE_LIMITED' | 'WEAK_PASSWORD' | 'INVALID_INVITE_CODE',
    public statusCode = 401,
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isStrongPassword(password: string): boolean {
  return password.length >= 8;
}

// ---------- register ----------

export interface RegisterInput {
  email: string;
  password: string;
  displayName?: string;
  inviteCode?: string;
}

export interface RegisterResult {
  user: PublicUser;
  verificationToken: string;
}

export async function register(input: RegisterInput, db: SqliteDb): Promise<RegisterResult> {
  const email = input.email.toLowerCase().trim();
  if (!isValidEmail(email)) {
    throw new AuthError('Invalid email address', 'INVALID_CREDENTIALS', 400);
  }
  if (!isStrongPassword(input.password)) {
    throw new AuthError('Password must be at least 8 characters', 'WEAK_PASSWORD', 400);
  }
  const existing = getUserByEmail(db, email);
  if (existing) {
    throw new AuthError('An account with this email already exists', 'EMAIL_EXISTS', 409);
  }
  const inviteCode = input.inviteCode?.trim().toUpperCase();
  const inviter = inviteCode ? getUserByInviteCode(db, inviteCode) : null;
  if (inviteCode && !inviter) {
    throw new AuthError('邀请码无效，请检查后重试', 'INVALID_INVITE_CODE', 400);
  }
  const passwordHash = await hashPassword(input.password);
  const verificationToken = generateToken();
  const verificationTokenExpiresAt = Date.now() + VERIFICATION_TOKEN_TTL_MS;
  const userData: Parameters<typeof createUser>[1] = {
    id: `usr_${randomBytes(8).toString('hex')}`,
    email,
    passwordHash,
    verificationToken,
    verificationTokenExpiresAt,
  };
  if (input.displayName !== undefined) userData.displayName = input.displayName;
  const createWithReferral = db.transaction(() => {
    const created = createUser(db, userData);
    if (inviter && inviteCode) {
      createUserReferral(db, {
        inviterUserId: inviter.id,
        inviteeUserId: created.id,
        inviteCode,
      });
    }
    return created;
  });
  const user = createWithReferral();
  return { user: toPublicUser(user), verificationToken };
}

// ---------- login ----------

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginResult {
  user: PublicUser;
  token: string;
  expiresAt: number;
}

export async function login(input: LoginInput, db: SqliteDb, options?: {
  userAgent?: string;
  ipAddress?: string;
}): Promise<LoginResult> {
  const email = input.email.toLowerCase().trim();
  const user = getUserByEmail(db, email);
  if (!user) {
    throw new AuthError('Invalid email or password', 'INVALID_CREDENTIALS');
  }
  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new AuthError('Invalid email or password', 'INVALID_CREDENTIALS');
  }
  const { token, hash } = generateSessionToken();
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const sessionData: Parameters<typeof createSession>[1] = {
    id: `sess_${randomBytes(8).toString('hex')}`,
    userId: user.id,
    tokenHash: hash,
    expiresAt,
  };
  if (options?.userAgent) sessionData.userAgent = options.userAgent;
  if (options?.ipAddress) sessionData.ipAddress = options.ipAddress;
  createSession(db, sessionData);
  return {
    user: toPublicUser(user),
    token,
    expiresAt,
  };
}

// ---------- logout ----------

export function logout(tokenHash: string, db: SqliteDb): void {
  const session = getSessionByTokenHash(db, tokenHash);
  if (session) {
    deleteSession(db, session.id);
  }
}

export function logoutByUserId(userId: string, db: SqliteDb): void {
  deleteAllUserSessions(db, userId);
}

// ---------- session validation ----------

export function validateSession(token: string, db: SqliteDb): PublicUser | null {
  const hash = hashToken(token);
  const session = getSessionByTokenHash(db, hash);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    deleteSession(db, session.id);
    return null;
  }
  // Touch session to update last_used_at
  touchSession(db, session.id);
  const user = getUserById(db, session.userId);
  return user ? toPublicUser(user) : null;
}

export function getSessionUser(token: string): PublicUser | null {
  try {
    const db = getDb();
    if (!db) return null;
    return validateSession(token, db);
  } catch {
    return null;
  }
}

// ---------- email verification ----------

export interface VerifyEmailResult {
  user: PublicUser;
  token?: string;
  expiresAt?: number;
}

export function verifyEmail(
  token: string,
  db: SqliteDb,
  options?: {
    userAgent?: string;
    ipAddress?: string;
    createSession?: boolean;
  },
): VerifyEmailResult {
  const user = getUserByVerificationToken(db, token);
  if (!user) {
    throw new AuthError('验证链接无效，请重新发送验证邮件', 'INVALID_TOKEN');
  }
  if (!user.verificationTokenExpiresAt || user.verificationTokenExpiresAt < Date.now()) {
    throw new AuthError('验证链接已过期，请重新发送验证邮件', 'TOKEN_EXPIRED');
  }
  verifyUserEmail(db, user.id);

  const verifiedUser = getUserById(db, user.id)!;
  const result: VerifyEmailResult = { user: toPublicUser(verifiedUser) };

  if (options?.createSession) {
    const sessionToken = generateSessionToken();
    const expiresAt = Date.now() + SESSION_TTL_MS;
    createSession(db, {
      id: `sess_${randomBytes(8).toString('hex')}`,
      userId: user.id,
      tokenHash: sessionToken.hash,
      expiresAt,
      userAgent: options.userAgent,
      ipAddress: options.ipAddress,
    });
    result.token = sessionToken.token;
    result.expiresAt = expiresAt;
  }

  return result;
}

export function resendEmailVerification(userId: string, db: SqliteDb): {
  user: PublicUser;
  verificationToken: string;
  expiresAt: number;
} {
  const user = getUserById(db, userId);
  if (!user) {
    throw new AuthError('用户不存在', 'INVALID_CREDENTIALS', 404);
  }
  if (user.emailVerified) {
    throw new AuthError('邮箱已验证，无需重复发送', 'INVALID_TOKEN', 400);
  }

  const verificationToken = generateToken();
  const expiresAt = Date.now() + VERIFICATION_TOKEN_TTL_MS;
  setUserVerificationToken(db, user.id, verificationToken, expiresAt);
  return { user: toPublicUser(user), verificationToken, expiresAt };
}

// ---------- password reset ----------

export interface RequestResetInput {
  email: string;
}

export function requestPasswordReset(input: RequestResetInput, db: SqliteDb): { token: string; expiresAt: number } | null {
  const email = input.email.toLowerCase().trim();
  const user = getUserByEmail(db, email);
  if (!user) return null; // Don't reveal whether email exists
  const token = generateToken();
  const expiresAt = Date.now() + RESET_TOKEN_TTL_MS;
  setUserResetToken(db, user.id, token, expiresAt);
  return { token, expiresAt };
}

export async function resetPassword(token: string, newPassword: string, db: SqliteDb): Promise<PublicUser> {
  if (!isStrongPassword(newPassword)) {
    throw new AuthError('Password must be at least 8 characters', 'WEAK_PASSWORD', 400);
  }
  const user = getUserByResetToken(db, token);
  if (!user) {
    throw new AuthError('Invalid or expired reset token', 'INVALID_TOKEN');
  }
  if (user.resetTokenExpiresAt! < Date.now()) {
    throw new AuthError('Reset token has expired', 'TOKEN_EXPIRED');
  }
  const passwordHash = await hashPassword(newPassword);
  updateUserPassword(db, user.id, passwordHash);
  return toPublicUser(user);
}

// ---------- profile update ----------

export function updateProfile(userId: string, patch: {
  displayName?: string | null;
  avatarUrl?: string | null;
}, db: SqliteDb): PublicUser {
  updateUserProfile(db, userId, patch);
  const user = getUserById(db, userId);
  return toPublicUser(user!);
}

export function getProfile(userId: string, db: SqliteDb): PublicUser | null {
  const user = getUserById(db, userId);
  return user ? toPublicUser(user) : null;
}

// ---------- cleanup ----------

export function cleanupExpiredSessions(db: SqliteDb): number {
  return deleteExpiredSessions(db);
}

// ---------- change password ----------

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  db: SqliteDb,
): Promise<void> {
  const user = getUserById(db, userId);
  if (!user) {
    throw new AuthError('User not found', 'INVALID_CREDENTIALS', 404);
  }
  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AuthError('Current password is incorrect', 'INVALID_CREDENTIALS', 400);
  }
  if (!isStrongPassword(newPassword)) {
    throw new AuthError('New password must be at least 8 characters', 'WEAK_PASSWORD', 400);
  }
  const passwordHash = await hashPassword(newPassword);
  updateUserPassword(db, userId, passwordHash);
}

// ---------- email helpers (templates) ----------

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildBrandedEmail(params: {
  preheader: string;
  title: string;
  intro: string;
  body: string;
  buttonLabel: string;
  url: string;
  notice: string;
}): string {
  const escapedUrl = escapeHtml(params.url);
  return `<!doctype html>
<html lang="zh-CN">
  <body style="margin:0;padding:0;background:#f6f8fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',Arial,sans-serif;color:#172033;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(params.preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f8fb;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e3e9f2;box-shadow:0 18px 48px rgba(19,32,51,0.10);">
            <tr>
              <td style="padding:28px 32px;background:#202733;">
                <div style="font-size:15px;letter-spacing:0.08em;color:#f0b15a;font-weight:800;">淘龙 AI</div>
                <div style="margin-top:10px;font-size:26px;line-height:1.35;color:#ffffff;font-weight:800;">${escapeHtml(params.title)}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <p style="margin:0 0 16px;font-size:16px;line-height:1.8;color:#26364d;">${escapeHtml(params.intro)}</p>
                <p style="margin:0 0 24px;font-size:16px;line-height:1.8;color:#26364d;">${escapeHtml(params.body)}</p>
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
                  <tr>
                    <td style="border-radius:999px;background:#ff6107;">
                      <a href="${escapedUrl}" style="display:inline-block;padding:14px 28px;color:#ffffff;text-decoration:none;font-size:16px;font-weight:800;border-radius:999px;">${escapeHtml(params.buttonLabel)}</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 10px;font-size:14px;line-height:1.7;color:#607089;">如果按钮无法打开，请复制下面的链接到浏览器：</p>
                <p style="margin:0 0 24px;font-size:13px;line-height:1.7;word-break:break-all;color:#e55706;"><a href="${escapedUrl}" style="color:#e55706;text-decoration:underline;">${escapedUrl}</a></p>
                <div style="padding:16px 18px;border-radius:12px;background:#fff8ef;border:1px solid #f4dfc4;color:#6f5a3c;font-size:14px;line-height:1.7;">${escapeHtml(params.notice)}</div>
              </td>
            </tr>
          </table>
          <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#8a98ad;">© 淘龙 AI · ceo@taolong.com</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildVerificationEmail(baseUrl: string, token: string, email: string): {
  subject: string;
  text: string;
  html: string;
} {
  const verifyUrl = `${baseUrl.replace(/\/$/, '')}/auth/verify?token=${token}&email=${encodeURIComponent(email)}`;
  const subject = '欢迎注册淘龙 AI，请完成邮箱验证';
  const text = [
    '欢迎注册淘龙 AI。',
    '',
    `请验证邮箱 ${email}，完成后即可登录并开始创建项目。`,
    '',
    `验证链接：${verifyUrl}`,
    '',
    '此链接 1 小时内有效。如果不是你本人注册，请忽略这封邮件。',
    '',
    '淘龙 AI',
  ].join('\n');
  const html = buildBrandedEmail({
    preheader: '验证邮箱后即可开始使用淘龙 AI。',
    title: '请验证你的邮箱',
    intro: '你好，欢迎加入淘龙 AI。',
    body: `请验证邮箱 ${email}，完成后即可登录并开始创建项目。`,
    buttonLabel: '立即验证邮箱',
    url: verifyUrl,
    notice: '此链接 1 小时内有效。如果不是你本人注册，请忽略这封邮件。',
  });
  return { subject, text, html };
}

export function buildResetEmail(baseUrl: string, token: string, email: string): {
  subject: string;
  text: string;
  html: string;
} {
  const resetUrl = `${baseUrl.replace(/\/$/, '')}/auth/reset-password?token=${token}&email=${encodeURIComponent(email)}`;
  const subject = '淘龙 AI 密码重置';
  const text = [
    '我们收到了你的密码重置请求。',
    '',
    `重置链接：${resetUrl}`,
    '',
    '此链接 1 小时内有效。如果不是你本人操作，请忽略这封邮件。',
    '',
    '淘龙 AI',
  ].join('\n');
  const html = buildBrandedEmail({
    preheader: '使用此链接重置你的淘龙 AI 密码。',
    title: '重置你的密码',
    intro: '我们收到了你的密码重置请求。',
    body: `请使用下面的按钮为 ${email} 设置新密码。`,
    buttonLabel: '重置密码',
    url: resetUrl,
    notice: '此链接 1 小时内有效。如果不是你本人操作，请忽略这封邮件。',
  });
  return { subject, text, html };
}
