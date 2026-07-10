import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  shouldReportRunCompletedFromMessage,
  telemetryPromptFromRunRequest,
} from '../src/server.js';
import {
  RUN_COMPLETION_REPORT_TTL_MS,
  createProjectConversationRunCompletionReporter,
} from '../src/ai/telemetry/chat-run-completion-reporting.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('Langfuse message finalization gate', () => {
  const terminalMessage = {
    id: 'assistant-1',
    role: 'assistant',
    content: 'final answer',
    runId: 'run-1',
    runStatus: 'succeeded',
  };

  it('does not report when only terminal runStatus has been persisted', () => {
    expect(
      shouldReportRunCompletedFromMessage(terminalMessage, {
        ...terminalMessage,
      }),
    ).toBe(false);
  });

  it('reports only on the final telemetry-marked message write', () => {
    expect(
      shouldReportRunCompletedFromMessage(terminalMessage, {
        ...terminalMessage,
        producedFiles: [],
        telemetryFinalized: true,
      }),
    ).toBe(true);
  });

  it('preserves legacy finalized terminal message reporting without an assistant role', () => {
    expect(
      shouldReportRunCompletedFromMessage(
        { ...terminalMessage, role: 'user' },
        { telemetryFinalized: true },
      ),
    ).toBe(true);

    expect(
      shouldReportRunCompletedFromMessage(
        { ...terminalMessage, role: undefined },
        { telemetryFinalized: true },
      ),
    ).toBe(true);
  });

  it('ignores finalized messages without a run id', () => {
    expect(
      shouldReportRunCompletedFromMessage(
        { ...terminalMessage, runId: undefined },
        { telemetryFinalized: true },
      ),
    ).toBe(false);
  });

  it('ignores non-terminal run statuses even if marked finalized', () => {
    expect(
      shouldReportRunCompletedFromMessage(
        { ...terminalMessage, runStatus: 'running' },
        { telemetryFinalized: true },
      ),
    ).toBe(false);
  });

  it('uses the explicit current prompt for telemetry instead of the full transcript', () => {
    expect(
      telemetryPromptFromRunRequest(
        '## user\npre-consent brief\n\n## assistant\ndraft\n\n## user\npost-consent revision',
        'post-consent revision',
      ),
    ).toBe('post-consent revision');
  });

  it('falls back to the legacy message when currentPrompt is absent', () => {
    expect(telemetryPromptFromRunRequest('legacy prompt', undefined)).toBe(
      'legacy prompt',
    );
  });
});

describe('project conversation run completion reporter', () => {
  const run = {
    id: 'run-1',
    projectId: 'project-1',
    conversationId: 'conversation-1',
    assistantMessageId: 'assistant-1',
    agentId: null,
    status: 'succeeded',
    createdAt: 1,
    updatedAt: 2,
    events: [],
  } as any;

  const savedMessage = {
    id: 'assistant-1',
    role: 'assistant',
    content: 'final answer',
    runId: 'run-1',
    runStatus: 'succeeded',
    endedAt: 3,
  };

  it('dedupes repeated run ids until the TTL evicts them', () => {
    vi.useFakeTimers();
    const reportRunCompleted = vi.fn().mockResolvedValue(undefined);
    const reporter = createProjectConversationRunCompletionReporter({
      db: {},
      dataDir: '/tmp/od-test',
      runs: { get: () => run },
      getAppVersion: () => null,
      reportRunCompleted,
    });

    const requestBody = { telemetryFinalized: true };
    expect(reporter({ savedMessage, requestBody })).toBe(true);
    expect(reporter({ savedMessage, requestBody })).toBe(false);
    expect(reportRunCompleted).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(RUN_COMPLETION_REPORT_TTL_MS);

    expect(reporter({ savedMessage, requestBody })).toBe(true);
    expect(reportRunCompleted).toHaveBeenCalledTimes(2);
  });

  it('swallows async report errors after warning', async () => {
    const warn = vi.fn();
    const reporter = createProjectConversationRunCompletionReporter({
      db: {},
      dataDir: '/tmp/od-test',
      runs: { get: () => run },
      getAppVersion: () => null,
      reportRunCompleted: vi.fn().mockRejectedValue(new Error('boom')),
      warn,
    });

    expect(() =>
      reporter({
        savedMessage,
        requestBody: { telemetryFinalized: true },
      }),
    ).not.toThrow();

    await vi.waitFor(() => {
      expect(warn).toHaveBeenCalledWith(
        '[langfuse-bridge] report failed:',
        'Error: boom',
      );
    });
  });
});
