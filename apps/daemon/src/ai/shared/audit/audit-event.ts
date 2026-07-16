export const AUDIT_EVENT_CATEGORIES = [
  'lifecycle',
  'boundary',
  'sop',
  'tool_permission',
  'model_call',
  'artifact',
  'billing',
] as const;

export type AuditEventCategory = (typeof AUDIT_EVENT_CATEGORIES)[number];

export const AUDIT_EVENT_DECISIONS = [
  'accepted',
  'rejected',
  'allowed',
  'denied',
  'started',
  'completed',
  'failed',
  'cancelled',
  'interrupted',
  'skipped',
] as const;

export type AuditEventDecision = (typeof AUDIT_EVENT_DECISIONS)[number];

export const SAFE_AUDIT_METADATA_KEYS = [
  'action',
  'adapter',
  'agentId',
  'artifactId',
  'fileCount',
  'language',
  'model',
  'modelEnhanced',
  'plannerOutcome',
  'fallbackReason',
  'pointsCost',
  'projectScope',
  'promptBytes',
  'promptChars',
  'promptPackRef',
  'provider',
  'reason',
  'revisionId',
  'slideCount',
  'sopVersion',
  'visualSystemId',
] as const;

export type SafeAuditMetadataKey = (typeof SAFE_AUDIT_METADATA_KEYS)[number];
export type SafeAuditMetadataValue = string | number | boolean | null;
export type SafeAuditMetadata = Partial<Record<SafeAuditMetadataKey, SafeAuditMetadataValue>>;

export interface AuditEvent {
  runId: string;
  sequence: number;
  category: AuditEventCategory;
  eventName: string;
  decision: AuditEventDecision;
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  timestamp: number;
  metadata: SafeAuditMetadata;
  durationMs?: number;
  inputTokens?: number | null;
  outputTokens?: number | null;
  cachedTokens?: number | null;
  costPoints?: number | null;
}

export type AuditEventDraft = Omit<AuditEvent, 'sequence' | 'metadata'> & {
  metadata?: SafeAuditMetadata;
};

export interface AuditEventSink {
  record(event: AuditEvent): void | Promise<void>;
}

export interface AuditEventPort {
  record(event: AuditEventDraft): AuditEvent;
}

const categorySet = new Set<string>(AUDIT_EVENT_CATEGORIES);
const decisionSet = new Set<string>(AUDIT_EVENT_DECISIONS);
const metadataKeySet = new Set<string>(SAFE_AUDIT_METADATA_KEYS);

export function validateSafeAuditMetadata(value: unknown): SafeAuditMetadata {
  if (value === undefined) return {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Audit metadata must be an object');
  }
  const result: SafeAuditMetadata = {};
  for (const [key, item] of Object.entries(value)) {
    if (!metadataKeySet.has(key)) throw new Error(`Unsafe audit metadata key: ${key}`);
    if (item !== null && typeof item !== 'string' && typeof item !== 'number' && typeof item !== 'boolean') {
      throw new Error(`Unsafe audit metadata value: ${key}`);
    }
    if (typeof item === 'number' && !Number.isFinite(item)) {
      throw new Error(`Non-finite audit metadata value: ${key}`);
    }
    if ((key === 'reason' || key === 'fallbackReason') && item !== null && (typeof item !== 'string' || !/^[a-z0-9_.-]{1,80}$/.test(item))) {
      throw new Error('Audit reason must be a safe reason code');
    }
    (result as Record<string, SafeAuditMetadataValue>)[key] = item;
  }
  JSON.stringify(result);
  return Object.freeze(result);
}

export function createAuditEventPort(input: {
  persist(event: AuditEventDraft & { metadata: SafeAuditMetadata }): AuditEvent;
  sinks?: readonly AuditEventSink[];
}): AuditEventPort {
  return {
    record(draft) {
      validateAuditEventDraft(draft);
      const normalized = { ...draft, metadata: validateSafeAuditMetadata(draft.metadata) };
      const event = input.persist(normalized);
      for (const sink of input.sinks ?? []) {
        try {
          const pending = sink.record(event);
          if (pending && typeof pending.then === 'function') void pending.catch(() => undefined);
        } catch {
          // The local persistence callback is the system of record. Optional
          // observability sinks must never change run or billing outcomes.
        }
      }
      return event;
    },
  };
}

export const STRUCTURED_JSON_AUDIT_RETENTION_DAYS = 30;

export function createStructuredJsonAuditSink(
  writeLine: (line: string) => void = console.info,
): AuditEventSink {
  return {
    record(event) {
      writeLine(JSON.stringify({
        type: 'agent_audit',
        retentionDays: STRUCTURED_JSON_AUDIT_RETENTION_DAYS,
        ...event,
      }));
    },
  };
}

export interface DisabledLangfuseAuditSink extends AuditEventSink {
  readonly enabled: false;
  readonly forwarded: 0;
}

export function createDisabledLangfuseAuditSink(): DisabledLangfuseAuditSink {
  return Object.freeze({
    enabled: false as const,
    forwarded: 0 as const,
    record() {
      // Reserved seam only: no environment/config reads and no network calls.
    },
  });
}

function validateAuditEventDraft(event: AuditEventDraft): void {
  if (!categorySet.has(event.category)) throw new Error('Invalid audit category');
  if (!decisionSet.has(event.decision)) throw new Error('Invalid audit decision');
  if (!/^[a-z][a-z0-9_.-]{2,80}$/.test(event.eventName)) throw new Error('Invalid audit event name');
  for (const [name, value] of [
    ['runId', event.runId],
    ['traceId', event.traceId],
    ['spanId', event.spanId],
    ['parentSpanId', event.parentSpanId],
  ] as const) {
    if (value !== undefined && !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(value)) {
      throw new Error(`Invalid audit ${name}`);
    }
  }
  if (!Number.isSafeInteger(event.timestamp) || event.timestamp < 0) throw new Error('Invalid audit timestamp');
  for (const [name, value] of [
    ['durationMs', event.durationMs],
    ['inputTokens', event.inputTokens],
    ['outputTokens', event.outputTokens],
    ['cachedTokens', event.cachedTokens],
    ['costPoints', event.costPoints],
  ] as const) {
    if (value !== undefined && value !== null && (!Number.isFinite(value) || value < 0)) {
      throw new Error(`Invalid audit ${name}`);
    }
  }
}
