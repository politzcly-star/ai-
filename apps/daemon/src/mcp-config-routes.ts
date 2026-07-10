import type { Express, Request } from 'express';

import {
  MCP_TEMPLATES as DEFAULT_MCP_TEMPLATES,
  readMcpConfig as defaultReadMcpConfig,
  writeMcpConfig as defaultWriteMcpConfig,
  type McpConfig,
  type McpTemplate,
} from './mcp-config.js';
import { isLocalSameOrigin as defaultIsLocalSameOrigin } from './origin-validation.js';

type McpConfigReader = (dataDir: string) => Promise<McpConfig>;
type McpConfigWriter = (dataDir: string, body: unknown) => Promise<McpConfig>;
type SameOriginGate = (
  req: Request,
  resolvedPort: number | string | null | undefined,
) => boolean;
type ResolvedPortInput =
  | number
  | string
  | null
  | undefined
  | (() => number | string | null | undefined);

export interface RegisterMcpConfigRoutesDeps {
  dataDir: string;
  resolvedPort: ResolvedPortInput;
  readMcpConfig?: McpConfigReader;
  writeMcpConfig?: McpConfigWriter;
  MCP_TEMPLATES?: McpTemplate[];
  isLocalSameOrigin?: SameOriginGate;
}

export function registerMcpConfigRoutes(
  app: Express,
  deps: RegisterMcpConfigRoutesDeps,
): void {
  const readConfig = deps.readMcpConfig ?? defaultReadMcpConfig;
  const writeConfig = deps.writeMcpConfig ?? defaultWriteMcpConfig;
  const templates = deps.MCP_TEMPLATES ?? DEFAULT_MCP_TEMPLATES;
  const sameOrigin = deps.isLocalSameOrigin ?? defaultIsLocalSameOrigin;

  // External MCP server configuration. Open Design connects to these as a
  // CLIENT and surfaces their tools to the underlying agent at spawn time.
  // GET returns user-saved entries plus the built-in template list so the UI
  // can render the "Add MCP server" picker without a second round-trip.
  app.get('/api/mcp/servers', async (req, res) => {
    if (!sameOrigin(req, currentResolvedPort(deps.resolvedPort))) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    try {
      const cfg = await readConfig(deps.dataDir);
      res.json({ servers: cfg.servers, templates });
    } catch (err) {
      res.status(500).json({ error: legacyErrorMessage(err) });
    }
  });

  app.put('/api/mcp/servers', async (req, res) => {
    if (!sameOrigin(req, currentResolvedPort(deps.resolvedPort))) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    try {
      const cfg = await writeConfig(deps.dataDir, req.body);
      res.json({ servers: cfg.servers, templates });
    } catch (err) {
      res.status(400).json({ error: legacyErrorMessage(err) });
    }
  });
}

function currentResolvedPort(input: ResolvedPortInput): number | string | null | undefined {
  return typeof input === 'function' ? input() : input;
}

function legacyErrorMessage(err: unknown): string {
  const maybeError = err as { message?: unknown } | null | undefined;
  return String(maybeError && maybeError.message ? maybeError.message : err);
}
