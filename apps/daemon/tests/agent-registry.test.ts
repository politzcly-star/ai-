import { describe, expect, it, vi } from 'vitest';

import { listAgentRegistryAgents } from '../src/ai/agents/agent-registry.js';

describe('agent registry helper', () => {
  it('reads app config from dataDir and detects agents with configured env', async () => {
    const agentCliEnv = {
      codex: { CODEX_HOME: 'D:\\codex-home' },
      qwen: { QWEN_BIN: 'D:\\tools\\qwen.exe' },
    };
    const agents = [
      { id: 'codex', name: 'Codex CLI', available: true },
      { id: 'qwen', name: 'Qwen Code', available: false },
    ];
    const readAppConfig = vi.fn(async () => ({ agentCliEnv }));
    const detectAgents = vi.fn(async () => agents);

    await expect(
      listAgentRegistryAgents('registry-data-dir', {
        readAppConfig,
        detectAgents,
      }),
    ).resolves.toBe(agents);

    expect(readAppConfig).toHaveBeenCalledWith('registry-data-dir');
    expect(detectAgents).toHaveBeenCalledWith(agentCliEnv);
  });

  it('detects agents with an empty env when app config has no agentCliEnv', async () => {
    const agents = [{ id: 'claude', name: 'Claude Code', available: true }];
    const readAppConfig = vi.fn(async () => ({}));
    const detectAgents = vi.fn(async () => agents);

    await expect(
      listAgentRegistryAgents('registry-data-dir', {
        readAppConfig,
        detectAgents,
      }),
    ).resolves.toBe(agents);

    expect(detectAgents).toHaveBeenCalledWith({});
  });

  it('propagates app config read errors', async () => {
    const error = new Error('config exploded');
    const readAppConfig = vi.fn(async () => {
      throw error;
    });
    const detectAgents = vi.fn();

    await expect(
      listAgentRegistryAgents('registry-data-dir', {
        readAppConfig,
        detectAgents,
      }),
    ).rejects.toBe(error);

    expect(detectAgents).not.toHaveBeenCalled();
  });

  it('propagates agent detection errors', async () => {
    const error = 'cli unavailable';
    const readAppConfig = vi.fn(async () => ({ agentCliEnv: {} }));
    const detectAgents = vi.fn(async () => {
      throw error;
    });

    await expect(
      listAgentRegistryAgents('registry-data-dir', {
        readAppConfig,
        detectAgents,
      }),
    ).rejects.toBe(error);
  });
});
