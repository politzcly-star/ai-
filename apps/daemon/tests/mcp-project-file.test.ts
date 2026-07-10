import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { syncClaudeProjectMcpFile } from '../src/ai/chat/mcp-spawn-context.js';
import type { McpServerConfig } from '../src/mcp-config.js';

const cwd = path.join('tmp', 'projects', 'proj_1');
const projectsDir = path.join('tmp', 'projects');
const servers: McpServerConfig[] = [
  {
    id: 'github',
    label: 'GitHub',
    transport: 'stdio',
    enabled: true,
    command: 'github-mcp',
  },
];

function createHarness(overrides: Partial<Parameters<typeof syncClaudeProjectMcpFile>[0]> = {}) {
  const buildClaudeMcpJson = vi.fn(() => ({ mcpServers: { github: { command: 'github-mcp' } } }));
  const fsPromises = {
    mkdir: vi.fn(async () => undefined),
    writeFile: vi.fn(async () => undefined),
    unlink: vi.fn(async () => undefined),
  };
  const input = {
    agentId: 'claude',
    cwd,
    projectsDir,
    enabledExternalMcp: servers,
    oauthTokensForSpawn: { github: 'tok' },
    buildClaudeMcpJson,
    isManagedProjectCwd: vi.fn(() => true),
    fsPromises,
    pathModule: path,
    consoleWarn: vi.fn(),
    ...overrides,
  };
  return { input, buildClaudeMcpJson, fsPromises };
}

describe('syncClaudeProjectMcpFile', () => {
  it('does nothing for non-Claude agents', async () => {
    const harness = createHarness({ agentId: 'codex' });

    await syncClaudeProjectMcpFile(harness.input);

    expect(harness.input.isManagedProjectCwd).not.toHaveBeenCalled();
    expect(harness.buildClaudeMcpJson).not.toHaveBeenCalled();
    expect(harness.fsPromises.writeFile).not.toHaveBeenCalled();
  });

  it('does nothing when cwd is not daemon-managed', async () => {
    const harness = createHarness({
      isManagedProjectCwd: vi.fn(() => false),
    });

    await syncClaudeProjectMcpFile(harness.input);

    expect(harness.input.isManagedProjectCwd).toHaveBeenCalledWith(cwd, projectsDir);
    expect(harness.buildClaudeMcpJson).not.toHaveBeenCalled();
    expect(harness.fsPromises.writeFile).not.toHaveBeenCalled();
  });

  it('writes pretty Claude MCP JSON into the project cwd when servers are enabled', async () => {
    const harness = createHarness();

    await syncClaudeProjectMcpFile(harness.input);

    const target = path.join(cwd, '.mcp.json');
    expect(harness.buildClaudeMcpJson).toHaveBeenCalledWith(servers, { github: 'tok' });
    expect(harness.fsPromises.mkdir).toHaveBeenCalledWith(path.dirname(target), { recursive: true });
    expect(harness.fsPromises.writeFile).toHaveBeenCalledWith(
      target,
      JSON.stringify({ mcpServers: { github: { command: 'github-mcp' } } }, null, 2),
      'utf8',
    );
  });

  it('does not write a file when buildClaudeMcpJson returns null', async () => {
    const harness = createHarness({
      buildClaudeMcpJson: vi.fn(() => null),
    });

    await syncClaudeProjectMcpFile(harness.input);

    expect(harness.fsPromises.mkdir).not.toHaveBeenCalled();
    expect(harness.fsPromises.writeFile).not.toHaveBeenCalled();
  });

  it('logs and continues when writing the project MCP file fails', async () => {
    const harness = createHarness({
      fsPromises: {
        mkdir: vi.fn(async () => undefined),
        writeFile: vi.fn(async () => {
          throw new Error('disk full');
        }),
        unlink: vi.fn(async () => undefined),
      },
    });

    await expect(syncClaudeProjectMcpFile(harness.input)).resolves.toBeUndefined();

    expect(harness.input.consoleWarn).toHaveBeenCalledWith(
      '[mcp-config] failed to write project .mcp.json:',
      'disk full',
    );
  });

  it('removes stale project MCP files when no servers are enabled', async () => {
    const harness = createHarness({ enabledExternalMcp: [] });

    await syncClaudeProjectMcpFile(harness.input);

    expect(harness.fsPromises.unlink).toHaveBeenCalledWith(path.join(cwd, '.mcp.json'));
    expect(harness.input.consoleWarn).not.toHaveBeenCalled();
  });

  it('silently ignores missing stale project MCP files', async () => {
    const enoent = Object.assign(new Error('missing'), { code: 'ENOENT' });
    const harness = createHarness({
      enabledExternalMcp: [],
      fsPromises: {
        mkdir: vi.fn(async () => undefined),
        writeFile: vi.fn(async () => undefined),
        unlink: vi.fn(async () => {
          throw enoent;
        }),
      },
    });

    await syncClaudeProjectMcpFile(harness.input);

    expect(harness.input.consoleWarn).not.toHaveBeenCalled();
  });

  it('logs and continues when stale project MCP file removal fails', async () => {
    const harness = createHarness({
      enabledExternalMcp: [],
      fsPromises: {
        mkdir: vi.fn(async () => undefined),
        writeFile: vi.fn(async () => undefined),
        unlink: vi.fn(async () => {
          throw new Error('permission denied');
        }),
      },
    });

    await expect(syncClaudeProjectMcpFile(harness.input)).resolves.toBeUndefined();

    expect(harness.input.consoleWarn).toHaveBeenCalledWith(
      '[mcp-config] failed to remove stale .mcp.json:',
      'permission denied',
    );
  });
});
