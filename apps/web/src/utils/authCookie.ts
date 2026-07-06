// Thin wrapper around the auth token cookie. The cookie is intentionally
// non-httpOnly so the client SPA can read it; the daemon only ever sees
// localStorage + Authorization headers, and the cookie mirrors the
// localStorage value for future use cases (e.g. a future server-rendered
// auth check in OD_WEB_OUTPUT_MODE=server).
//
// Attributes:
//   Path     = /
//   SameSite = Lax
//   Secure   = window.location.protocol === 'https:'
//   Max-Age  = 30 days (matches SESSION_TTL_MS on the daemon)

const COOKIE_NAME = 'od:auth:token';
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

function isBrowser(): boolean {
  return typeof document !== 'undefined';
}

function isSecure(): boolean {
  if (!isBrowser()) return false;
  return window.location.protocol === 'https:';
}

export function readAuthCookie(): string | null {
  if (!isBrowser()) return null;
  const prefix = `${COOKIE_NAME}=`;
  const parts = document.cookie.split(';');
  for (const raw of parts) {
    const trimmed = raw.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

export function writeAuthCookie(token: string): void {
  if (!isBrowser()) return;
  const segments = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${MAX_AGE_SECONDS}`,
  ];
  if (isSecure()) segments.push('Secure');
  document.cookie = segments.join('; ');
}

export function clearAuthCookie(): void {
  if (!isBrowser()) return;
  const segments = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isSecure()) segments.push('Secure');
  document.cookie = segments.join('; ');
}
