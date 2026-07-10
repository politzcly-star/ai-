import { describe, expect, it, vi } from 'vitest';

import {
  resolveMcpSpawnContext,
  type McpSpawnContextDeps,
} from '../src/ai/chat/mcp-spawn-context.js';
import type { McpConfig, McpServerConfig } from '../src/mcp-config.js';
import type { StoredMcpToken } from '../src/mcp-tokens.js';

const enabledHttpServer = (
  id: string,
  label = id,
): McpServerConfig => ({
  id,
  label,
  transport: 'http',
  enabled: true,
  url: `https://${id}.example.test/mcp`,
});

const token = (accessToken: string): StoredMcpToken => ({
  accessToken,
  tokenType: 'Bearer',
  savedAt: 1,
});

function makeDeps(
  config: McpConfig,
  stored: Record<string, StoredMcpToken>,
  overrides: Partial<McpSpawnContextDeps> = {},
): McpSpawnContextDeps {
  return {
    readMcpConfig: vi.fn(async () => config),
    readAllTokens: vi.fn(async () => stored),
    isTokenExpired: vi.fn(() => false),
    refreshAndPersistToken: vi.fn(async () => null),
    consoleWarn: vi.fn(),
    ...overrides,
  };
}

describe('resolveMcpSpawnContext', () => {
  it('connects an enabled server with a valid stored token', async () => {
    const github = enabledHttpServer('github', 'GitHub');
    const disabled = { ...enabledHttpServer('disabled'), enabled: false };
    const deps = makeDeps(
      { servers: [github, disabled] },
      {
        github: token('gh-access'),
        disabled: token('disabled-access'),
        unrelated: token('unused-access'),
      },
    );

    const result = await resolveMcpSpawnContext({
      dataDir: 'runtime-data',
      deps,
    });

    expect(result.enabledExternalMcp).toEqual([github]);
    expect(result.oauthTokensForSpawn).toEqual({ github: 'gh-access' });
    expect(result.connectedExternalMcp).toEqual([
      { id: 'github', label: 'GitHub' },
    ]);
    expect(deps.refreshAndPersistToken).not.toHaveBeenCalled();
    expect(deps.consoleWarn).not.toHaveBeenCalled();
  });

  it('refreshes an expired token and uses the refreshed access token', async () => {
    const github = enabledHttpServer('github', 'GitHub');
    const expired = {
      ...token('old-access'),
      refreshToken: 'refresh-token',
    };
    const refreshed = token('new-access');
    const deps = makeDeps(
      { servers: [github] },
      { github: expired },
      {
        isTokenExpired: vi.fn(() => true),
        refreshAndPersistToken: vi.fn(async () => refreshed),
      },
    );

    const result = await resolveMcpSpawnContext({
      dataDir: 'runtime-data',
      deps,
    });

    expect(deps.refreshAndPersistToken).toHaveBeenCalledWith(
      'runtime-data',
      'github',
      expired,
    );
    expect(result.oauthTokensForSpawn).toEqual({ github: 'new-access' });
    expect(result.connectedExternalMcp).toEqual([
      { id: 'github', label: 'GitHub' },
    ]);
    expect(deps.consoleWarn).not.toHaveBeenCalled();
  });

  it('warns and excludes an expired token when refresh is unavailable', async () => {
    const github = enabledHttpServer('github', 'GitHub');
    const deps = makeDeps(
      { servers: [github] },
      { github: token('old-access') },
      { isTokenExpired: vi.fn(() => true) },
    );

    const result = await resolveMcpSpawnContext({
      dataDir: 'runtime-data',
      deps,
    });

    expect(result.oauthTokensForSpawn).toEqual({});
    expect(result.connectedExternalMcp).toEqual([]);
    expect(deps.refreshAndPersistToken).not.toHaveBeenCalled();
    expect(deps.consoleWarn).toHaveBeenCalledWith(
      '[mcp-oauth] skipping expired token for',
      'github',
      '— reconnect required',
    );
  });

  it('falls back to empty context and warns when config and token reads fail', async () => {
    const configError = new Error('config boom');
    const tokenError = new Error('token boom');
    const deps = makeDeps(
      { servers: [enabledHttpServer('github')] },
      { github: token('gh-access') },
      {
        readMcpConfig: vi.fn(async () => {
          throw configError;
        }),
        readAllTokens: vi.fn(async () => {
          throw tokenError;
        }),
      },
    );

    const result = await resolveMcpSpawnContext({
      dataDir: 'runtime-data',
      deps,
    });

    expect(result).toEqual({
      enabledExternalMcp: [],
      oauthTokensForSpawn: {},
      connectedExternalMcp: [],
    });
    expect(deps.consoleWarn).toHaveBeenCalledWith(
      '[mcp-config] read failed:',
      'config boom',
    );
    expect(deps.consoleWarn).toHaveBeenCalledWith(
      '[mcp-tokens] read failed:',
      'token boom',
    );
  });
});
