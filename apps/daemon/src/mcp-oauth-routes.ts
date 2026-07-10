import type { Express, Request } from 'express';

import { type McpServerConfig, readMcpConfig } from './mcp-config.js';
import {
  beginAuth,
  exchangeCodeForToken,
  PendingAuthCache,
  type BeginAuthResult,
  type ExchangeCodeInput,
  type OAuthTokenResponse,
  type PendingAuthState,
} from './mcp-oauth.js';
import {
  clearToken,
  getToken,
  setToken,
  type StoredMcpToken,
} from './mcp-tokens.js';
import { isLocalSameOrigin } from './origin-validation.js';

type McpConfigReader = (dataDir: string) => Promise<{ servers: McpServerConfig[] }>;
type SameOriginGate = (req: Request, resolvedPort: number | string | null | undefined) => boolean;
type PendingAuthCacheLike = Pick<PendingAuthCache, 'put' | 'consume'>;
type ResolvedPortInput =
  | number
  | string
  | null
  | undefined
  | (() => number | string | null | undefined);
type BeginAuthFn = (input: {
  serverId: string;
  serverUrl: string;
  redirectUri: string;
  dataDir: string;
  fetchImpl?: typeof fetch;
}) => Promise<BeginAuthResult>;
type ExchangeCodeForTokenFn = (
  input: ExchangeCodeInput,
) => Promise<OAuthTokenResponse>;

export interface RegisterMcpOAuthRoutesDeps {
  dataDir: string;
  resolvedPort: ResolvedPortInput;
  readMcpConfig?: McpConfigReader;
  pendingAuthCache?: PendingAuthCacheLike;
  beginAuth?: BeginAuthFn;
  exchangeCodeForToken?: ExchangeCodeForTokenFn;
  getToken?: typeof getToken;
  setToken?: typeof setToken;
  clearToken?: typeof clearToken;
  isLocalSameOrigin?: SameOriginGate;
  fetchImpl?: typeof fetch;
}

const defaultPendingAuthCache = new PendingAuthCache();

export function registerMcpOAuthRoutes(
  app: Express,
  deps: RegisterMcpOAuthRoutesDeps,
): void {
  const readConfig = deps.readMcpConfig ?? readMcpConfig;
  const pendingAuthCache = deps.pendingAuthCache ?? defaultPendingAuthCache;
  const beginAuthFn = deps.beginAuth ?? beginAuth;
  const exchangeCodeForTokenFn = deps.exchangeCodeForToken ?? exchangeCodeForToken;
  const getTokenFn = deps.getToken ?? getToken;
  const setTokenFn = deps.setToken ?? setToken;
  const clearTokenFn = deps.clearToken ?? clearToken;
  const sameOrigin = deps.isLocalSameOrigin ?? isLocalSameOrigin;

  app.post('/api/mcp/oauth/start', async (req, res) => {
    if (!sameOrigin(req, currentResolvedPort(deps.resolvedPort))) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    const serverId =
      typeof req.body?.serverId === 'string' ? req.body.serverId.trim() : '';
    if (!serverId) {
      return res.status(400).json({ error: 'serverId is required' });
    }
    try {
      const cfg = await readConfig(deps.dataDir);
      const server = cfg.servers.find((s) => s.id === serverId);
      if (!server) {
        return res.status(404).json({ error: `unknown serverId ${serverId}` });
      }
      if (server.transport !== 'http' && server.transport !== 'sse') {
        return res
          .status(400)
          .json({ error: 'OAuth flow only applies to http/sse transports' });
      }
      if (!server.url) {
        return res.status(400).json({ error: 'server has no URL configured' });
      }
      const redirectUri = mcpOAuthCallbackUrl(req);
      console.log(
        `[mcp-oauth] start serverId=${serverId} url=${server.url} redirect=${redirectUri}`,
      );
      const result = await beginAuthFn({
        serverId,
        serverUrl: server.url,
        redirectUri,
        dataDir: deps.dataDir,
        fetchImpl: deps.fetchImpl ?? fetch,
      });
      pendingAuthCache.put(result.state, result.pending);
      console.log(
        `[mcp-oauth] start ok serverId=${serverId} authServer=${result.pending.authServerIssuer} clientId=${result.pending.clientId}`,
      );
      res.json({
        authorizeUrl: result.authorizeUrl,
        state: result.state,
        redirectUri,
      });
    } catch (err) {
      const msg = errorMessage(err);
      console.error(`[mcp-oauth] start failed serverId=${serverId}:`, msg);
      res.status(502).json({ error: msg });
    }
  });

  // Public endpoint - the OAuth provider's user-agent redirect lands here
  // after the user approves. We deliberately do NOT enforce
  // isLocalSameOrigin: in cloud the daemon IS the public origin, and even
  // locally the request comes back from the OAuth provider's redirect
  // (no Origin header at all on a top-level navigation).
  app.get('/api/mcp/oauth/callback', async (req, res) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const error = typeof req.query.error === 'string' ? req.query.error : '';
    if (error) {
      return res.status(400).type('html').send(renderOAuthResultPage({
        ok: false,
        message: `Auth provider returned error: ${error}`,
      }));
    }
    if (!code || !state) {
      return res.status(400).type('html').send(renderOAuthResultPage({
        ok: false,
        message: 'Missing code or state — open Settings → External MCP servers and click Connect again.',
      }));
    }
    const pending = pendingAuthCache.consume(state);
    if (!pending) {
      return res.status(400).type('html').send(renderOAuthResultPage({
        ok: false,
        message: 'Auth state expired or already used. Click Connect again.',
      }));
    }
    try {
      const tokenResp = await exchangeCodeForTokenFn({
        tokenEndpoint: pending.tokenEndpoint,
        clientId: pending.clientId,
        clientSecret: pending.clientSecret,
        redirectUri: pending.redirectUri,
        code,
        codeVerifier: pending.codeVerifier,
        resource: pending.resourceUrl,
      });
      const stored = storedTokenFromOAuthResponse(tokenResp, pending);
      await setTokenFn(deps.dataDir, pending.serverId, stored);
      res.type('html').send(renderOAuthResultPage({
        ok: true,
        serverId: pending.serverId,
      }));
    } catch (err) {
      console.error(
        '[mcp-oauth] callback failed:',
        errorMessage(err),
      );
      res.status(502).type('html').send(renderOAuthResultPage({
        ok: false,
        message: errorMessage(err),
      }));
    }
  });

  app.get('/api/mcp/oauth/status', async (req, res) => {
    if (!sameOrigin(req, currentResolvedPort(deps.resolvedPort))) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    const serverId =
      typeof req.query.serverId === 'string' ? req.query.serverId.trim() : '';
    if (!serverId) return res.status(400).json({ error: 'serverId is required' });
    try {
      const tok = await getTokenFn(deps.dataDir, serverId);
      if (!tok) return res.json({ connected: false });
      res.json({
        connected: true,
        expiresAt: tok.expiresAt ?? null,
        scope: tok.scope ?? null,
        savedAt: tok.savedAt,
      });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err) });
    }
  });

  app.post('/api/mcp/oauth/disconnect', async (req, res) => {
    if (!sameOrigin(req, currentResolvedPort(deps.resolvedPort))) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    const serverId =
      typeof req.body?.serverId === 'string' ? req.body.serverId.trim() : '';
    if (!serverId) return res.status(400).json({ error: 'serverId is required' });
    try {
      await clearTokenFn(deps.dataDir, serverId);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err) });
    }
  });
}

/**
 * Resolve the daemon's public base URL - the origin the user's browser
 * (or the OAuth provider) reaches us at. Order of precedence:
 *
 *   1. `OD_PUBLIC_BASE_URL` env var. Cloud and packaged-electron deployments
 *      set this to the externally-routable URL (e.g. `https://app.example.com`).
 *   2. `req.protocol://req.get('host')` from the inbound request. Works in
 *      local dev and most reverse-proxy setups (Express respects
 *      `trust proxy` so X-Forwarded-* headers are honored).
 *
 * The OAuth callback URI is derived from this - it MUST be reachable from
 * the user's browser, otherwise the redirect after auth lands on
 * ERR_CONNECTION_REFUSED. Misconfiguration is loud: the OAuth provider
 * will reject `redirect_uri` mismatches.
 */
function getPublicBaseUrl(req: Request): string {
  const env = process.env.OD_PUBLIC_BASE_URL;
  if (env && /^https?:\/\//i.test(env)) {
    return env.replace(/\/+$/u, '');
  }
  const proto = req.protocol || 'http';
  const host = req.get('host');
  if (!host) return `http://localhost:${process.env.OD_PORT ?? '7456'}`;
  return `${proto}://${host}`;
}

function mcpOAuthCallbackUrl(req: Request): string {
  return `${getPublicBaseUrl(req)}/api/mcp/oauth/callback`;
}

function currentResolvedPort(input: ResolvedPortInput): number | string | null | undefined {
  return typeof input === 'function' ? input() : input;
}

function storedTokenFromOAuthResponse(
  tokenResp: OAuthTokenResponse,
  pending: PendingAuthState,
): StoredMcpToken {
  const stored: StoredMcpToken = {
    accessToken: tokenResp.access_token,
    refreshToken: tokenResp.refresh_token,
    tokenType: tokenResp.token_type ?? 'Bearer',
    scope: tokenResp.scope ?? pending.scope,
    expiresAt:
      typeof tokenResp.expires_in === 'number'
        ? Date.now() + tokenResp.expires_in * 1000
        : undefined,
    savedAt: Date.now(),
    // Persist the OAuth client context so refresh-token rotation can
    // hit the same client_id / token endpoint the upstream issued the
    // refresh_token to. Refresh tokens are client-bound (RFC 6749 §6).
    tokenEndpoint: pending.tokenEndpoint,
    clientId: pending.clientId,
    clientSecret: pending.clientSecret,
    authServerIssuer: pending.authServerIssuer,
    redirectUri: pending.redirectUri,
    resourceUrl: pending.resourceUrl,
  };
  return stored;
}

/**
 * Render the small HTML page that the OAuth callback returns to the
 * user's browser tab. It posts a message back to the opener (the
 * Settings dialog window) and offers a manual close button. We keep
 * the markup pure HTML/CSS - no external scripts, no React - so the
 * page works even if the opener was closed and the user just sees a
 * static success/failure screen.
 */
function renderOAuthResultPage(opts: { ok: boolean; serverId?: string; message?: string }): string {
  const ok = Boolean(opts.ok);
  const title = ok ? 'Connected' : 'Authorization failed';
  const heading = ok ? '✅ Connected' : '⚠️ Authorization failed';
  const body = ok
    ? `Your MCP server <code>${escapeHtml(opts.serverId ?? '')}</code> is now connected. You can close this tab and return to Open Design.`
    : escapeHtml(opts.message ?? 'Authorization could not be completed.');
  const accent = ok ? '#1a7f37' : '#cf222e';
  const payload = ok
    ? { type: 'mcp-oauth', ok: true, serverId: opts.serverId ?? null }
    : { type: 'mcp-oauth', ok: false, message: opts.message ?? null };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} — Open Design</title>
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  :root { color-scheme: light dark; }
  html, body { height: 100%; margin: 0; }
  body {
    display: flex; align-items: center; justify-content: center;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, sans-serif;
    background: #f6f7f9; color: #1f2328; padding: 24px;
  }
  @media (prefers-color-scheme: dark) {
    body { background: #0d1117; color: #e6edf3; }
    .card { background: #161b22; border-color: #30363d; }
    code { background: #1f242c; }
  }
  .card {
    max-width: 420px; width: 100%; padding: 28px 28px 22px; border-radius: 12px;
    background: white; border: 1px solid #d0d7de; box-shadow: 0 8px 24px rgba(0,0,0,.06);
    text-align: left;
  }
  h1 { margin: 0 0 8px; font-size: 18px; color: ${accent}; }
  p  { margin: 0 0 16px; font-size: 14px; line-height: 1.55; }
  code { background: #f3f4f6; padding: 1px 6px; border-radius: 4px; font-size: 12.5px; }
  button {
    appearance: none; border: 1px solid #d0d7de; background: white;
    border-radius: 8px; padding: 8px 14px; font-size: 13px; cursor: pointer;
  }
  button:hover { background: #f6f8fa; }
  @media (prefers-color-scheme: dark) {
    button { background: #21262d; border-color: #30363d; color: #e6edf3; }
    button:hover { background: #30363d; }
  }
</style>
</head>
<body>
  <div class="card">
    <h1>${escapeHtml(heading)}</h1>
    <p>${body}</p>
    <button type="button" onclick="window.close()">Close this tab</button>
  </div>
  <script>
    try {
      var payload = ${JSON.stringify(payload)};
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage(payload, '*');
      }
      if (window.BroadcastChannel) {
        var bc = new BroadcastChannel('open-design-mcp-oauth');
        bc.postMessage(payload);
        bc.close();
      }
    } catch (e) { /* ignore postMessage failures */ }
  </script>
</body>
</html>`;
}

function escapeHtml(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function errorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message?: unknown }).message);
  }
  return String(err);
}
