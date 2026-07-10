import fs from 'node:fs';
import type { Express } from 'express';
import { SIDECAR_DEFAULTS, SIDECAR_ENV } from '@taolong/sidecar-proto';
import { buildMcpInstallPayload, type McpInstallPayload } from './mcp-install-info.js';
import { isLocalSameOrigin as defaultIsLocalSameOrigin } from './origin-validation.js';

export interface RegisterMcpInstallInfoRouteDeps {
  cliPath: string;
  dataDir: string;
  resolvedPort: number | (() => number);
  env?: NodeJS.ProcessEnv;
  execPath?: string;
  platform?: NodeJS.Platform;
  existsSync?: (path: string) => boolean;
  now?: () => number;
  ttlMs?: number;
  isLocalSameOrigin?: typeof defaultIsLocalSameOrigin;
  onResolve?: () => void;
}

// Surfaces the absolute paths to the daemon's Node-compatible runtime and
// CLI entry so the Settings MCP server panel can render snippets that work
// even when `od` is not on PATH. Cached per registration because these
// paths cannot change without a daemon restart.
export function registerMcpInstallInfoRoute(
  app: Express,
  deps: RegisterMcpInstallInfoRouteDeps,
): void {
  const ttlMs = deps.ttlMs ?? 5000;
  const env = deps.env ?? process.env;
  const existsSync = deps.existsSync ?? fs.existsSync;
  const now = deps.now ?? Date.now;
  const isLocalSameOrigin = deps.isLocalSameOrigin ?? defaultIsLocalSameOrigin;
  let installInfoCache: { t: number; payload: McpInstallPayload } | null = null;

  const resolvePort = () =>
    typeof deps.resolvedPort === 'function' ? deps.resolvedPort() : deps.resolvedPort;

  app.get('/api/mcp/install-info', (req, res) => {
    const port = resolvePort();
    if (!isLocalSameOrigin(req, port, env)) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }

    const t = now();
    if (installInfoCache && t - installInfoCache.t < ttlMs) {
      return res.json(installInfoCache.payload);
    }

    deps.onResolve?.();

    const sidecarIpcPath = env[SIDECAR_ENV.IPC_PATH];
    const isSidecarMode = sidecarIpcPath != null && sidecarIpcPath.length > 0;
    const sidecarEnv: Record<string, string> = {};
    if (isSidecarMode) {
      const ns = env[SIDECAR_ENV.NAMESPACE];
      if (ns != null && ns !== SIDECAR_DEFAULTS.namespace) {
        sidecarEnv[SIDECAR_ENV.NAMESPACE] = ns;
      }
      const ipcBase = env[SIDECAR_ENV.IPC_BASE];
      if (ipcBase != null && ipcBase.length > 0) {
        sidecarEnv[SIDECAR_ENV.IPC_BASE] = ipcBase;
      }
    }

    const execPath = deps.execPath ?? process.execPath;
    const payload = buildMcpInstallPayload({
      cliPath: deps.cliPath,
      cliExists: existsSync(deps.cliPath),
      execPath,
      nodeExists: existsSync(execPath),
      port,
      platform: deps.platform ?? process.platform,
      dataDir: deps.dataDir,
      electronAsNode: env.ELECTRON_RUN_AS_NODE === '1',
      isSidecarMode,
      sidecarEnv,
    });
    installInfoCache = { t, payload };
    res.json(payload);
  });
}

export const registerMcpInstallInfoRoutes = registerMcpInstallInfoRoute;
