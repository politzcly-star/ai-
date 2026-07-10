import { refreshAccessToken } from './mcp-oauth.js';
import { setToken, type StoredMcpToken } from './mcp-tokens.js';

/**
 * Refresh an expired token using the OAuth client context that the original
 * authorization-code exchange persisted alongside the token. Refresh tokens
 * are bound (RFC 6749 section 6) to the client that received them, so we MUST
 * refresh against the same `tokenEndpoint` / `clientId` / `clientSecret` pair.
 * Tokens persisted before that context was recorded can't be safely refreshed;
 * the caller treats `null` as "needs reconnect".
 */
export async function refreshAndPersistToken(
  dataDir: string,
  serverId: string,
  current: StoredMcpToken,
): Promise<StoredMcpToken | null> {
  if (!current.refreshToken) return null;
  if (!current.tokenEndpoint || !current.clientId) return null;

  const tokenResp = await refreshAccessToken({
    tokenEndpoint: current.tokenEndpoint,
    clientId: current.clientId,
    clientSecret: current.clientSecret,
    refreshToken: current.refreshToken,
    scope: current.scope,
    resource: current.resourceUrl,
  });

  const next: StoredMcpToken = {
    accessToken: tokenResp.access_token,
    refreshToken: tokenResp.refresh_token ?? current.refreshToken,
    tokenType: tokenResp.token_type ?? 'Bearer',
    scope: tokenResp.scope ?? current.scope,
    expiresAt:
      typeof tokenResp.expires_in === 'number'
        ? Date.now() + tokenResp.expires_in * 1000
        : undefined,
    savedAt: Date.now(),
    tokenEndpoint: current.tokenEndpoint,
    clientId: current.clientId,
    clientSecret: current.clientSecret,
    authServerIssuer: current.authServerIssuer,
    redirectUri: current.redirectUri,
    resourceUrl: current.resourceUrl,
  };

  await setToken(dataDir, serverId, next);
  return next;
}
