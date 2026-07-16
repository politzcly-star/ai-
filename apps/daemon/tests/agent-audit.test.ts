import { describe, expect, it, vi } from 'vitest';

import {
  AUDIT_EVENT_CATEGORIES,
  createAuditEventPort,
  createDisabledLangfuseAuditSink,
  createStructuredJsonAuditSink,
  STRUCTURED_JSON_AUDIT_RETENTION_DAYS,
  validateSafeAuditMetadata,
  type AuditEvent,
  type AuditEventDraft,
} from '../src/ai/shared/audit/audit-event.js';

const draft: AuditEventDraft = {
  runId: 'run_1',
  category: 'boundary',
  eventName: 'boundary.input',
  decision: 'accepted',
  traceId: 'trace_1',
  spanId: 'span_1',
  timestamp: Date.parse('2026-07-12T00:00:00.000Z'),
  metadata: { promptChars: 12, promptBytes: 12 },
};

describe('agent audit primitives', () => {
  it('freezes the required taxonomy and accepts only allowlisted scalar metadata', () => {
    expect(AUDIT_EVENT_CATEGORIES).toEqual([
      'lifecycle', 'boundary', 'sop', 'tool_permission', 'model_call', 'artifact', 'billing',
    ]);
    expect(validateSafeAuditMetadata({
      provider: 'openai',
      slideCount: 3,
      modelEnhanced: false,
      plannerOutcome: 'fallback',
      fallbackReason: 'planner_output_rejected',
      promptPackRef: null,
    })).toEqual({
      provider: 'openai',
      slideCount: 3,
      modelEnhanced: false,
      plannerOutcome: 'fallback',
      fallbackReason: 'planner_output_rejected',
      promptPackRef: null,
    });
  });

  it('rejects raw or nested metadata before persistence', () => {
    for (const unsafe of [
      { prompt: 'raw prompt' },
      { output: 'raw model output' },
      { apiKey: 'secret' },
      { reason: { nested: true } },
      { reason: 'provider raw failure' },
      { reason: 'raw\nprompt' },
      { fallbackReason: 'raw planner output' },
      { promptChars: Number.NaN },
    ]) {
      expect(() => validateSafeAuditMetadata(unsafe)).toThrow();
    }

    const persist = vi.fn();
    const port = createAuditEventPort({ persist: persist as never });
    expect(() => port.record({ ...draft, metadata: { prompt: 'raw' } as never })).toThrow();
    expect(persist).not.toHaveBeenCalled();
  });

  it('persists first and isolates optional sink failures', async () => {
    const persisted: AuditEvent = { ...draft, metadata: draft.metadata ?? {}, sequence: 1 };
    const persist = vi.fn(() => persisted);
    const port = createAuditEventPort({
      persist,
      sinks: [
        { record: () => { throw new Error('optional sink failed'); } },
        { record: async () => { throw new Error('optional async sink failed'); } },
      ],
    });
    expect(port.record(draft)).toEqual(persisted);
    expect(persist).toHaveBeenCalledOnce();
    await Promise.resolve();
  });

  it('writes one parseable safe JSON line with the operator retention contract', () => {
    const lines: string[] = [];
    const event: AuditEvent = {
      ...draft,
      sequence: 4,
      metadata: { reason: 'safe_reason', promptChars: 12 },
      inputTokens: null,
      outputTokens: null,
      cachedTokens: null,
      costPoints: 7,
    };
    createStructuredJsonAuditSink((line) => lines.push(line)).record(event);
    expect(lines).toHaveLength(1);
    expect(lines[0]?.includes('\n')).toBe(false);
    expect(JSON.parse(lines[0]!)).toMatchObject({
      type: 'agent_audit',
      retentionDays: STRUCTURED_JSON_AUDIT_RETENTION_DAYS,
      runId: 'run_1',
      sequence: 4,
      metadata: { reason: 'safe_reason', promptChars: 12 },
    });
  });

  it('keeps the Langfuse seam disabled and side-effect free', () => {
    const sink = createDisabledLangfuseAuditSink();
    expect(sink).toMatchObject({ enabled: false, forwarded: 0 });
    expect(() => sink.record({ ...draft, sequence: 1, metadata: draft.metadata ?? {} })).not.toThrow();
    expect(sink.forwarded).toBe(0);
  });
});
