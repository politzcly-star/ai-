import { describe, expect, it, vi } from 'vitest';

import { applyChatRunMetadata } from '../src/ai/chat/run-metadata.js';

describe('applyChatRunMetadata', () => {
  it('writes all supported non-empty string fields', () => {
    const run = {};

    applyChatRunMetadata(
      run,
      {
        projectId: 'project-1',
        conversationId: 'conversation-1',
        assistantMessageId: 'assistant-1',
        clientRequestId: 'client-1',
        agentId: 'agent-1',
        model: 'model-1',
        reasoning: 'high',
        skillId: 'skill-1',
        designSystemId: 'design-1',
        message: 'message-1',
        currentPrompt: 'current-1',
      },
      vi.fn(() => undefined),
    );

    expect(run).toEqual({
      projectId: 'project-1',
      conversationId: 'conversation-1',
      assistantMessageId: 'assistant-1',
      clientRequestId: 'client-1',
      agentId: 'agent-1',
      model: 'model-1',
      reasoning: 'high',
      skillId: 'skill-1',
      designSystemId: 'design-1',
    });
  });

  it('does not overwrite existing metadata with empty strings or non-strings', () => {
    const run = {
      projectId: 'existing-project',
      conversationId: 'existing-conversation',
      assistantMessageId: 'existing-assistant',
      clientRequestId: 'existing-client',
      agentId: 'existing-agent',
      model: 'existing-model',
      reasoning: 'existing-reasoning',
      skillId: 'existing-skill',
      designSystemId: 'existing-design',
      userPrompt: 'existing-prompt',
    };

    applyChatRunMetadata(
      run,
      {
        projectId: '',
        conversationId: 123,
        assistantMessageId: null,
        clientRequestId: false,
        agentId: '',
        model: undefined,
        reasoning: {},
        skillId: [],
        designSystemId: '',
        message: 'message-1',
        currentPrompt: 'current-1',
      },
      vi.fn(() => undefined),
    );

    expect(run).toEqual({
      projectId: 'existing-project',
      conversationId: 'existing-conversation',
      assistantMessageId: 'existing-assistant',
      clientRequestId: 'existing-client',
      agentId: 'existing-agent',
      model: 'existing-model',
      reasoning: 'existing-reasoning',
      skillId: 'existing-skill',
      designSystemId: 'existing-design',
      userPrompt: 'existing-prompt',
    });
  });

  it('writes telemetry prompt when the resolver returns a string', () => {
    const run = {};
    const telemetryPromptFromRunRequest = vi.fn(() => 'telemetry prompt');

    applyChatRunMetadata(
      run,
      { message: 'message-1', currentPrompt: 'current-1' },
      telemetryPromptFromRunRequest,
    );

    expect(telemetryPromptFromRunRequest).toHaveBeenCalledWith(
      'message-1',
      'current-1',
    );
    expect(run).toEqual({ userPrompt: 'telemetry prompt' });

    const emptyPromptRun = { userPrompt: 'existing-prompt' };
    applyChatRunMetadata(
      emptyPromptRun,
      { message: 'message-1', currentPrompt: 'current-1' },
      vi.fn(() => ''),
    );

    expect(emptyPromptRun).toEqual({ userPrompt: '' });
  });

  it('does not write telemetry prompt when the resolver returns undefined or non-string values', () => {
    const undefinedRun = { userPrompt: 'existing-prompt' };
    applyChatRunMetadata(
      undefinedRun,
      { message: 'message-1', currentPrompt: 'current-1' },
      vi.fn(() => undefined),
    );

    const nonStringRun = { userPrompt: 'existing-prompt' };
    applyChatRunMetadata(
      nonStringRun,
      { message: 'message-1', currentPrompt: 'current-1' },
      vi.fn(() => 123),
    );

    expect(undefinedRun).toEqual({ userPrompt: 'existing-prompt' });
    expect(nonStringRun).toEqual({ userPrompt: 'existing-prompt' });
  });

  it('keeps whitespace-only string fields because the starter only checks truthiness', () => {
    const run = {};

    applyChatRunMetadata(
      run,
      {
        projectId: '   ',
        conversationId: ' \t ',
        assistantMessageId: '\n',
        clientRequestId: ' client ',
        agentId: ' agent ',
        model: ' model ',
        reasoning: ' reasoning ',
        skillId: ' skill ',
        designSystemId: ' design ',
      },
      vi.fn(() => undefined),
    );

    expect(run).toEqual({
      projectId: '   ',
      conversationId: ' \t ',
      assistantMessageId: '\n',
      clientRequestId: ' client ',
      agentId: ' agent ',
      model: ' model ',
      reasoning: ' reasoning ',
      skillId: ' skill ',
      designSystemId: ' design ',
    });
  });
});
