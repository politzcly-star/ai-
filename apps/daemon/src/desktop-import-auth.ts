import { createHmac, timingSafeEqual } from 'node:crypto';

let desktopAuthSecret: Buffer | null = null;
let desktopAuthEverRegistered = process.env.OD_REQUIRE_DESKTOP_AUTH === '1';

const consumedImportNonces = new Map<string, number>();

export const DESKTOP_IMPORT_TOKEN_TTL_MS = 60_000;
export const DESKTOP_IMPORT_TOKEN_HEADER = 'x-od-desktop-import-token';
export const DESKTOP_IMPORT_TOKEN_FIELD_SEP = '~';

export function setDesktopAuthSecret(secret: Buffer | null): void {
  desktopAuthSecret = secret;
  if (secret != null) {
    desktopAuthEverRegistered = true;
  }
  consumedImportNonces.clear();
}

export function isDesktopAuthRegistered(): boolean {
  return desktopAuthSecret != null;
}

export function isDesktopAuthGateActive(): boolean {
  return desktopAuthEverRegistered;
}

/**
 * Test-only helper. Production cleanup may clear the secret, but must not
 * silently relax the sticky gate once desktop auth has been registered.
 */
export function resetDesktopAuthForTests(): void {
  desktopAuthSecret = null;
  desktopAuthEverRegistered = process.env.OD_REQUIRE_DESKTOP_AUTH === '1';
  consumedImportNonces.clear();
}

function pruneExpiredImportNonces(now: number): void {
  for (const [nonce, exp] of consumedImportNonces) {
    if (exp <= now) consumedImportNonces.delete(nonce);
  }
}

function timingSafeStringEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function signDesktopImportToken(
  secret: Buffer,
  baseDir: string,
  options: { nonce: string; exp: string },
): string {
  const signature = createHmac('sha256', secret)
    .update(`${baseDir}\n${options.nonce}\n${options.exp}`)
    .digest('base64url');
  return [options.nonce, options.exp, signature].join(DESKTOP_IMPORT_TOKEN_FIELD_SEP);
}

export type DesktopImportTokenVerification =
  | { ok: true; nonce: string; exp: number }
  | { ok: false; reason: string };

export function verifyDesktopImportToken(
  secret: Buffer,
  baseDir: string,
  token: string,
  now: number,
  consumedNonces: Map<string, number>,
): DesktopImportTokenVerification {
  if (typeof token !== 'string' || token.length === 0) {
    return { ok: false, reason: 'token missing' };
  }
  const parts = token.split(DESKTOP_IMPORT_TOKEN_FIELD_SEP);
  if (parts.length !== 3) {
    return { ok: false, reason: 'token shape invalid' };
  }
  const [nonce, expISO, signature] = parts;
  if (nonce.length === 0 || expISO.length === 0 || signature.length === 0) {
    return { ok: false, reason: 'token shape invalid' };
  }
  const expMs = Date.parse(expISO);
  if (!Number.isFinite(expMs)) {
    return { ok: false, reason: 'token expiry invalid' };
  }
  if (expMs <= now) {
    return { ok: false, reason: 'token expired' };
  }
  if (expMs - now > DESKTOP_IMPORT_TOKEN_TTL_MS * 2) {
    return { ok: false, reason: 'token expiry exceeds permitted window' };
  }
  const expected = createHmac('sha256', secret)
    .update(`${baseDir}\n${nonce}\n${expISO}`)
    .digest('base64url');
  if (!timingSafeStringEquals(expected, signature)) {
    return { ok: false, reason: 'token signature invalid' };
  }
  if (consumedNonces.has(nonce)) {
    return { ok: false, reason: 'token nonce already used' };
  }
  return { ok: true, nonce, exp: expMs };
}

type DesktopImportGateError =
  | {
      status: 503;
      code: 'DESKTOP_AUTH_PENDING';
      message: 'desktop auth required but secret not yet registered';
      options: {
        details: { hint: 'restart desktop or wait for sidecar registration' };
        retryable: true;
      };
    }
  | {
      status: 403;
      code: 'FORBIDDEN';
      message: 'desktop import token rejected';
      options: { details: { reason: string } };
    };

export type DesktopImportGateValidation =
  | { ok: true; trustedPickerImport: boolean }
  | ({ ok: false } & DesktopImportGateError);

export function validateDesktopImportTokenGate(
  baseDir: string,
  headerValue: string | undefined,
  now = Date.now(),
): DesktopImportGateValidation {
  if (!desktopAuthEverRegistered) {
    return { ok: true, trustedPickerImport: false };
  }
  if (desktopAuthSecret == null) {
    return {
      ok: false,
      status: 503,
      code: 'DESKTOP_AUTH_PENDING',
      message: 'desktop auth required but secret not yet registered',
      options: {
        details: { hint: 'restart desktop or wait for sidecar registration' },
        retryable: true,
      },
    };
  }

  const token = typeof headerValue === 'string' ? headerValue : '';
  pruneExpiredImportNonces(now);
  const verification = verifyDesktopImportToken(
    desktopAuthSecret,
    baseDir,
    token,
    now,
    consumedImportNonces,
  );
  if (verification.ok === false) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'desktop import token rejected',
      options: { details: { reason: verification.reason } },
    };
  }

  consumedImportNonces.set(verification.nonce, verification.exp);
  return { ok: true, trustedPickerImport: true };
}
