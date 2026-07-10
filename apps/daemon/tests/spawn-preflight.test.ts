import { describe, expect, it, vi } from 'vitest';

import {
  prepareAgentSpawnPreflight,
  type AgentDefinitionForSpawnPreflight,
  type AgentSpawnPreflightDeps,
} from '../src/ai/chat/spawn-preflight.js';

const promptError = {
  code: 'AGENT_PROMPT_TOO_LARGE',
  message: 'prompt too large',
  bytes: 20,
  limit: 10,
};

const cmdShimError = {
  code: 'AGENT_PROMPT_TOO_LARGE',
  message: 'cmd shim too large',
  commandLineLength: 40_000,
  limit: 32_511,
};

const directExeError = {
  code: 'AGENT_PROMPT_TOO_LARGE',
  message: 'direct exe too large',
  commandLineLength: 40_000,
  limit: 32_511,
};

function makeDef(): AgentDefinitionForSpawnPreflight {
  return {
    id: 'deepseek',
    name: 'DeepSeek',
    maxPromptArgBytes: 10,
    buildArgs: vi.fn(
      (
        prompt: string,
        imagePaths: string[],
        extraAllowedDirs: string[],
        options,
        runtimeContext,
      ) => [
        'exec',
        prompt,
        ...imagePaths,
        ...extraAllowedDirs,
        options.model ?? 'default',
        runtimeContext.cwd,
      ],
    ),
  };
}

function makeDeps(
  overrides: Partial<AgentSpawnPreflightDeps> = {},
): AgentSpawnPreflightDeps {
  return {
    checkPromptArgvBudget: vi.fn(() => null),
    readAppConfig: vi.fn(async () => ({
      agentCliEnv: { deepseek: { DEEPSEEK_BIN: 'C:\\tools\\deepseek.cmd' } },
    })),
    agentCliEnvForAgent: vi.fn((prefs, agentId) => prefs?.[agentId] ?? {}),
    resolveAgentBin: vi.fn(() => 'C:\\tools\\deepseek.cmd'),
    checkWindowsCmdShimCommandLineBudget: vi.fn(() => null),
    checkWindowsDirectExeCommandLineBudget: vi.fn(() => null),
    ...overrides,
  };
}

function runPreflight(
  def: AgentDefinitionForSpawnPreflight,
  deps: AgentSpawnPreflightDeps,
) {
  return prepareAgentSpawnPreflight({
    def,
    agentId: 'deepseek',
    composed: 'hello',
    safeImages: ['C:\\uploads\\one.png'],
    extraAllowedDirs: ['C:\\skills'],
    agentOptions: { model: 'deepseek-chat', reasoning: null },
    effectiveCwd: 'C:\\projects\\demo',
    runtimeDataDir: 'runtime-data',
    deps,
  });
}

describe('prepareAgentSpawnPreflight', () => {
  it('returns prompt argv budget failures before reading config or building args', async () => {
    const def = makeDef();
    const deps = makeDeps({
      checkPromptArgvBudget: vi.fn(() => promptError),
    });

    const result = await runPreflight(def, deps);

    expect(result).toEqual({ ok: false, error: promptError });
    expect(deps.readAppConfig).not.toHaveBeenCalled();
    expect(def.buildArgs).not.toHaveBeenCalled();
    expect(deps.checkWindowsCmdShimCommandLineBudget).not.toHaveBeenCalled();
    expect(deps.checkWindowsDirectExeCommandLineBudget).not.toHaveBeenCalled();
  });

  it('falls back to empty configured env when readAppConfig fails', async () => {
    const def = makeDef();
    const deps = makeDeps({
      readAppConfig: vi.fn(async () => {
        throw new Error('config unavailable');
      }),
    });

    const result = await runPreflight(def, deps);

    expect(result).toMatchObject({
      ok: true,
      configuredAgentEnv: {},
      resolvedBin: 'C:\\tools\\deepseek.cmd',
    });
    expect(deps.agentCliEnvForAgent).not.toHaveBeenCalled();
    expect(deps.resolveAgentBin).toHaveBeenCalledWith('deepseek', {});
  });

  it('returns cmd shim budget failures after args are built', async () => {
    const def = makeDef();
    const deps = makeDeps({
      checkWindowsCmdShimCommandLineBudget: vi.fn(() => cmdShimError),
    });

    const result = await runPreflight(def, deps);

    expect(result).toEqual({ ok: false, error: cmdShimError });
    expect(def.buildArgs).toHaveBeenCalledWith(
      'hello',
      ['C:\\uploads\\one.png'],
      ['C:\\skills'],
      { model: 'deepseek-chat', reasoning: null },
      { cwd: 'C:\\projects\\demo' },
    );
    expect(deps.checkWindowsDirectExeCommandLineBudget).not.toHaveBeenCalled();
  });

  it('returns direct exe budget failures after cmd shim budget passes', async () => {
    const def = makeDef();
    const deps = makeDeps({
      resolveAgentBin: vi.fn(() => 'C:\\tools\\deepseek.exe'),
      checkWindowsDirectExeCommandLineBudget: vi.fn(() => directExeError),
    });

    const result = await runPreflight(def, deps);

    expect(result).toEqual({ ok: false, error: directExeError });
    expect(deps.checkWindowsCmdShimCommandLineBudget).toHaveBeenCalled();
    expect(deps.checkWindowsDirectExeCommandLineBudget).toHaveBeenCalled();
  });

  it('returns configured env, resolved bin, and args on the success path', async () => {
    const def = makeDef();
    const deps = makeDeps();

    const result = await runPreflight(def, deps);

    expect(result).toEqual({
      ok: true,
      configuredAgentEnv: { DEEPSEEK_BIN: 'C:\\tools\\deepseek.cmd' },
      resolvedBin: 'C:\\tools\\deepseek.cmd',
      args: [
        'exec',
        'hello',
        'C:\\uploads\\one.png',
        'C:\\skills',
        'deepseek-chat',
        'C:\\projects\\demo',
      ],
    });
    expect(deps.resolveAgentBin).toHaveBeenCalledWith('deepseek', {
      DEEPSEEK_BIN: 'C:\\tools\\deepseek.cmd',
    });
  });
});
