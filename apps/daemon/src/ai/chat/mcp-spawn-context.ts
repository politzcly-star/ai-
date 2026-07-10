import type { McpConfig, McpServerConfig } from '../../mcp-config.js';
import type { StoredMcpToken } from '../../mcp-tokens.js';

export interface McpSpawnContextDeps {
  readMcpConfig(dataDir: string): Promise<McpConfig>;
  readAllTokens(dataDir: string): Promise<Record<string, StoredMcpToken>>;
  isTokenExpired(token: StoredMcpToken): boolean;
  refreshAndPersistToken(
    dataDir: string,
    serverId: string,
    current: StoredMcpToken,
  ): Promise<StoredMcpToken | null>;
  consoleWarn(...args: unknown[]): void;
}

export interface McpSpawnContextInput {
  dataDir: string;
  deps: McpSpawnContextDeps;
}

export interface ConnectedExternalMcp {
  id: string;
  label?: string;
}

export interface McpSpawnContext {
  enabledExternalMcp: McpServerConfig[];
  oauthTokensForSpawn: Record<string, string>;
  connectedExternalMcp: ConnectedExternalMcp[];
}

type PathModule = {
  dirname(path: string): string;
  join(...paths: string[]): string;
};

type FsPromises = {
  mkdir(path: string, options: { recursive: true }): Promise<unknown>;
  writeFile(path: string, data: string, encoding: 'utf8'): Promise<unknown>;
  unlink(path: string): Promise<unknown>;
};

export interface SyncClaudeProjectMcpFileInput {
  agentId: string;
  cwd: string | null | undefined;
  projectsDir: string;
  enabledExternalMcp: McpServerConfig[];
  oauthTokensForSpawn: Record<string, string>;
  buildClaudeMcpJson(
    servers: McpServerConfig[],
    oauthTokens?: Record<string, string>,
  ): unknown;
  isManagedProjectCwd(cwd: string | null | undefined, projectsDir: string): boolean;
  fsPromises: FsPromises;
  pathModule: PathModule;
  consoleWarn(...args: unknown[]): void;
}

function warningErrorArg(err: unknown): unknown {
  if (err && typeof err === 'object' && 'message' in err) {
    const message = (err as { message?: unknown }).message;
    if (message) return message;
  }
  return err;
}

export async function resolveMcpSpawnContext({
  dataDir,
  deps,
}: McpSpawnContextInput): Promise<McpSpawnContext> {
  const {
    readMcpConfig,
    readAllTokens,
    isTokenExpired,
    refreshAndPersistToken,
    consoleWarn,
  } = deps;

  let externalMcpConfig: McpConfig = { servers: [] };
  try {
    externalMcpConfig = await readMcpConfig(dataDir);
  } catch (err: unknown) {
    consoleWarn('[mcp-config] read failed:', warningErrorArg(err));
  }
  const enabledExternalMcp = externalMcpConfig.servers.filter((s) => s.enabled);
  const oauthTokensForSpawn: Record<string, string> = {};
  try {
    const stored = await readAllTokens(dataDir);
    for (const [serverId, tok] of Object.entries(stored)) {
      if (!enabledExternalMcp.find((s) => s.id === serverId)) continue;
      // Default to the persisted access token; null it out if expired so
      // we never inject a stale Authorization header. The model treats a
      // server with a Bearer pinned as connected and discourages re-auth,
      // which is the worst possible UX when the token is going to 401 every call.
      let access = isTokenExpired(tok) ? null : tok.accessToken;
      if (isTokenExpired(tok) && tok.refreshToken) {
        try {
          const refreshed = await refreshAndPersistToken(
            dataDir,
            serverId,
            tok,
          );
          if (refreshed) access = refreshed.accessToken;
        } catch (err: unknown) {
          consoleWarn(
            '[mcp-oauth] refresh failed for',
            serverId,
            warningErrorArg(err),
          );
        }
      }
      if (access) {
        oauthTokensForSpawn[serverId] = access;
      } else {
        consoleWarn(
          '[mcp-oauth] skipping expired token for',
          serverId,
          '— reconnect required',
        );
      }
    }
  } catch (err: unknown) {
    consoleWarn('[mcp-tokens] read failed:', warningErrorArg(err));
  }
  const connectedExternalMcp = enabledExternalMcp
    .filter((s) => typeof oauthTokensForSpawn[s.id] === 'string')
    .map((s) => ({ id: s.id, label: s.label }));

  return {
    enabledExternalMcp,
    oauthTokensForSpawn,
    connectedExternalMcp,
  };
}

export async function syncClaudeProjectMcpFile({
  agentId,
  cwd,
  projectsDir,
  enabledExternalMcp,
  oauthTokensForSpawn,
  buildClaudeMcpJson,
  isManagedProjectCwd,
  fsPromises,
  pathModule,
  consoleWarn,
}: SyncClaudeProjectMcpFileInput): Promise<void> {
  if (agentId !== 'claude' || !isManagedProjectCwd(cwd, projectsDir)) return;

  const target = pathModule.join(cwd as string, '.mcp.json');
  if (enabledExternalMcp.length > 0) {
    try {
      const claudeMcp = buildClaudeMcpJson(
        enabledExternalMcp,
        oauthTokensForSpawn,
      );
      if (claudeMcp) {
        await fsPromises.mkdir(pathModule.dirname(target), { recursive: true });
        await fsPromises.writeFile(
          target,
          JSON.stringify(claudeMcp, null, 2),
          'utf8',
        );
      }
    } catch (err: unknown) {
      consoleWarn(
        '[mcp-config] failed to write project .mcp.json:',
        warningErrorArg(err),
      );
    }
  } else {
    try {
      await fsPromises.unlink(target);
    } catch (err: unknown) {
      if (
        !(err && typeof err === 'object' && 'code' in err && err.code === 'ENOENT')
      ) {
        consoleWarn(
          '[mcp-config] failed to remove stale .mcp.json:',
          warningErrorArg(err),
        );
      }
    }
  }
}
