import { describe, expect, it, vi } from 'vitest';

import {
  INVALID_CUSTOM_MODEL_DETAIL,
  PROVIDER_PROTOCOL_ERROR,
  isProviderProtocol,
  runAgentConnectionDiagnostics,
  runProviderConnectionDiagnostics,
  runProviderModelDiscoveryDiagnostics,
} from '../src/ai/providers/provider-diagnostics.js';

describe('provider diagnostics helper', () => {
  it('validates the provider protocol allowlist', () => {
    expect(isProviderProtocol('openai')).toBe(true);
    expect(isProviderProtocol('ollama')).toBe(true);
    expect(isProviderProtocol('bad')).toBe(false);
  });

  it('rejects malformed provider model discovery inputs before calling discovery', async () => {
    const listProviderModels = vi.fn();

    await expect(
      runProviderModelDiscoveryDiagnostics(
        { protocol: 'bad', baseUrl: 'https://api.example.test', apiKey: 'sk' },
        undefined,
        { listProviderModels },
      ),
    ).resolves.toEqual({
      status: 'error',
      error: {
        status: 400,
        code: 'BAD_REQUEST',
        message: PROVIDER_PROTOCOL_ERROR,
      },
    });

    await expect(
      runProviderModelDiscoveryDiagnostics(
        { protocol: 'openai', baseUrl: ' ', apiKey: 'sk' },
        undefined,
        { listProviderModels },
      ),
    ).resolves.toMatchObject({
      status: 'error',
      error: { message: 'baseUrl and apiKey are required' },
    });
    expect(listProviderModels).not.toHaveBeenCalled();
  });

  it('passes provider model discovery inputs through unchanged', async () => {
    const signal = new AbortController().signal;
    const listProviderModels = vi.fn(async () => ({
      ok: true,
      kind: 'success' as const,
      latencyMs: 12,
      status: 200,
      models: [{ id: 'gpt-test', label: 'GPT Test' }],
    }));

    await expect(
      runProviderModelDiscoveryDiagnostics(
        {
          protocol: 'openai',
          baseUrl: 'https://api.example.test/v1',
          apiKey: 'sk-test',
          apiVersion: '2024-10-21',
        },
        signal,
        { listProviderModels },
      ),
    ).resolves.toMatchObject({
      status: 'ok',
      result: { ok: true, kind: 'success' },
    });
    expect(listProviderModels).toHaveBeenCalledWith({
      protocol: 'openai',
      baseUrl: 'https://api.example.test/v1',
      apiKey: 'sk-test',
      apiVersion: '2024-10-21',
      signal,
    });
  });

  it('validates provider connection inputs before calling the smoke test', async () => {
    const testProviderConnection = vi.fn();

    await expect(
      runProviderConnectionDiagnostics(
        { protocol: 'openai', baseUrl: 'https://api.example.test/v1' },
        undefined,
        { testProviderConnection },
      ),
    ).resolves.toMatchObject({
      status: 'error',
      error: { message: 'baseUrl, apiKey, and model are required' },
    });
    expect(testProviderConnection).not.toHaveBeenCalled();
  });

  it('passes provider connection inputs through unchanged', async () => {
    const signal = new AbortController().signal;
    const testProviderConnection = vi.fn(async () => ({
      ok: true,
      kind: 'success' as const,
      latencyMs: 7,
      model: 'gpt-test',
      status: 200,
      sample: 'ok',
    }));

    await expect(
      runProviderConnectionDiagnostics(
        {
          protocol: 'azure',
          baseUrl: 'https://azure.example.test',
          apiKey: 'sk-test',
          model: 'deployment-a',
          apiVersion: '2024-10-21',
        },
        signal,
        { testProviderConnection },
      ),
    ).resolves.toMatchObject({
      status: 'ok',
      result: { ok: true, kind: 'success', model: 'gpt-test' },
    });
    expect(testProviderConnection).toHaveBeenCalledWith({
      protocol: 'azure',
      baseUrl: 'https://azure.example.test',
      apiKey: 'sk-test',
      model: 'deployment-a',
      apiVersion: '2024-10-21',
      signal,
    });
  });

  it('rejects blank agent ids before calling the agent smoke test', async () => {
    const testAgentConnection = vi.fn();

    await expect(
      runAgentConnectionDiagnostics(
        { agentId: '   ' },
        undefined,
        { testAgentConnection },
      ),
    ).resolves.toMatchObject({
      status: 'error',
      error: { message: 'agentId is required' },
    });
    expect(testAgentConnection).not.toHaveBeenCalled();
  });

  it('returns invalid_model_id for unsafe custom agent models before spawning', async () => {
    const testAgentConnection = vi.fn();

    await expect(
      runAgentConnectionDiagnostics(
        { agentId: 'codex', model: '--not-a-model' },
        undefined,
        {
          getAgentDef: () => ({
            id: 'codex',
            name: 'Codex CLI',
            reasoningOptions: [{ id: 'high' }],
          }),
          isKnownModel: () => false,
          sanitizeCustomModel: () => null,
          testAgentConnection,
          now: vi.fn().mockReturnValueOnce(100).mockReturnValueOnce(123),
        },
      ),
    ).resolves.toEqual({
      status: 'ok',
      result: {
        ok: false,
        kind: 'invalid_model_id',
        latencyMs: 23,
        model: '--not-a-model',
        agentName: 'Codex CLI',
        detail: INVALID_CUSTOM_MODEL_DETAIL,
      },
    });
    expect(testAgentConnection).not.toHaveBeenCalled();
  });

  it('passes sanitized agent model, allowlisted reasoning, env, and signal through', async () => {
    const signal = new AbortController().signal;
    const agentCliEnv = { codex: { CODEX_HOME: '~/codex-test' } };
    const testAgentConnection = vi.fn(async () => ({
      ok: true,
      kind: 'success' as const,
      latencyMs: 11,
      model: 'gpt-5',
      agentName: 'Codex CLI',
      sample: 'ok',
    }));

    await expect(
      runAgentConnectionDiagnostics(
        {
          agentId: 'codex',
          model: ' new-model ',
          reasoning: 'high',
          agentCliEnv,
        },
        signal,
        {
          getAgentDef: () => ({
            id: 'codex',
            name: 'Codex CLI',
            reasoningOptions: [{ id: 'high' }],
          }),
          isKnownModel: () => false,
          sanitizeCustomModel: () => 'new-model',
          testAgentConnection,
        },
      ),
    ).resolves.toMatchObject({
      status: 'ok',
      result: { ok: true, kind: 'success', model: 'gpt-5' },
    });
    expect(testAgentConnection).toHaveBeenCalledWith({
      agentId: 'codex',
      model: 'new-model',
      reasoning: 'high',
      agentCliEnv,
      signal,
    });
  });

  it('drops invalid agent reasoning options before spawning', async () => {
    const testAgentConnection = vi.fn(async () => ({
      ok: true,
      kind: 'success' as const,
      latencyMs: 11,
      model: 'gpt-5',
      agentName: 'Codex CLI',
      sample: 'ok',
    }));

    await runAgentConnectionDiagnostics(
      { agentId: 'codex', model: 'gpt-5', reasoning: 'not-valid' },
      undefined,
      {
        getAgentDef: () => ({
          id: 'codex',
          name: 'Codex CLI',
          reasoningOptions: [{ id: 'high' }],
        }),
        isKnownModel: () => true,
        sanitizeCustomModel: () => {
          throw new Error('sanitize should not run for known models');
        },
        testAgentConnection,
      },
    );

    expect(testAgentConnection).toHaveBeenCalledWith(
      expect.objectContaining({
        agentId: 'codex',
        model: 'gpt-5',
        reasoning: undefined,
      }),
    );
  });
});
