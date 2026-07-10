import { describe, expect, it, vi } from 'vitest';

import { resolveChatAgentOptions } from '../src/ai/chat/agent-options.js';

function makeDeps() {
  return {
    isKnownModel: vi.fn((def: { id: string }, modelId: string) =>
      def.id === 'codex' && modelId === 'gpt-5-codex',
    ),
    sanitizeCustomModel: vi.fn((modelId: string) =>
      modelId === 'bad model' ? null : modelId.trim(),
    ),
  };
}

describe('resolveChatAgentOptions', () => {
  it('returns null model for non-string model values', () => {
    const deps = makeDeps();

    const result = resolveChatAgentOptions({
      def: { id: 'codex' },
      model: 42,
      reasoning: null,
      ...deps,
    });

    expect(result).toEqual({ model: null, reasoning: null });
    expect(deps.isKnownModel).not.toHaveBeenCalled();
    expect(deps.sanitizeCustomModel).not.toHaveBeenCalled();
  });

  it('keeps known model strings unchanged', () => {
    const deps = makeDeps();

    const result = resolveChatAgentOptions({
      def: { id: 'codex' },
      model: 'gpt-5-codex',
      reasoning: null,
      ...deps,
    });

    expect(result).toEqual({ model: 'gpt-5-codex', reasoning: null });
    expect(deps.isKnownModel).toHaveBeenCalledWith(
      { id: 'codex' },
      'gpt-5-codex',
    );
    expect(deps.sanitizeCustomModel).not.toHaveBeenCalled();
  });

  it('sanitizes unknown model strings and preserves a null sanitizer result', () => {
    const deps = makeDeps();

    expect(
      resolveChatAgentOptions({
        def: { id: 'codex' },
        model: 'custom/model ',
        reasoning: null,
        ...deps,
      }),
    ).toEqual({ model: 'custom/model', reasoning: null });

    expect(
      resolveChatAgentOptions({
        def: { id: 'codex' },
        model: 'bad model',
        reasoning: null,
        ...deps,
      }),
    ).toEqual({ model: null, reasoning: null });
    expect(deps.sanitizeCustomModel).toHaveBeenCalledWith('custom/model ');
    expect(deps.sanitizeCustomModel).toHaveBeenCalledWith('bad model');
  });

  it('returns a matching reasoning id only for string reasoning and array options', () => {
    const deps = makeDeps();

    expect(
      resolveChatAgentOptions({
        def: { id: 'codex', reasoningOptions: [{ id: 'low' }, { id: 'high' }] },
        model: null,
        reasoning: 'high',
        ...deps,
      }),
    ).toEqual({ model: null, reasoning: 'high' });

    expect(
      resolveChatAgentOptions({
        def: { id: 'codex', reasoningOptions: [{ id: 'low' }] },
        model: null,
        reasoning: 'missing',
        ...deps,
      }),
    ).toEqual({ model: null, reasoning: null });
  });

  it('returns null reasoning when reasoning is not a string or options are absent/non-array', () => {
    const deps = makeDeps();

    expect(
      resolveChatAgentOptions({
        def: { id: 'codex', reasoningOptions: [{ id: 'low' }] },
        model: null,
        reasoning: 1,
        ...deps,
      }),
    ).toEqual({ model: null, reasoning: null });

    expect(
      resolveChatAgentOptions({
        def: { id: 'codex' },
        model: null,
        reasoning: 'low',
        ...deps,
      }),
    ).toEqual({ model: null, reasoning: null });

    expect(
      resolveChatAgentOptions({
        def: { id: 'codex', reasoningOptions: { id: 'low' } },
        model: null,
        reasoning: 'low',
        ...deps,
      }),
    ).toEqual({ model: null, reasoning: null });
  });
});
