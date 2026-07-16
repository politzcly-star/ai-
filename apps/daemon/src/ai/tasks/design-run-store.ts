import { randomUUID } from 'node:crypto';

import {
  AGENT_RUN_RETENTION_DAYS,
  appendAgentRunAuditEvent,
  appendAgentRunEvent,
  beginAgentRunPersistence,
  createOrGetAgentRun,
  createOrGetRejectedAgentRun,
  deleteTerminalAgentRunsBefore,
  getAgentRun,
  getArtifactVersion,
  getAgentRunByTicket,
  listAgentRunAuditEvents,
  listAgentRunEvents,
  reconcileIncompleteAgentRuns,
  requestAgentRunCancel,
  type AgentRunStatus,
  type AgentRunRejectionScope,
  type SqliteDb,
} from '../../db.js';
import { parsePptRevisionSnapshot } from '../ppt/revision.js';
import {
  createAuditEventPort,
  type AuditEvent,
  type AuditEventDraft,
  type AuditEventPort,
  type AuditEventSink,
} from '../shared/audit/audit-event.js';

export type DesignRunStage =
  | 'created' | 'brief_analyzed' | 'outline_planned' | 'slides_planned'
  | 'rendered' | 'quality_checked' | 'persisted' | 'completed' | 'failed' | 'cancelled' | 'interrupted';
export type DesignRunStatus = AgentRunStatus;
export type DesignRunEventKind = 'started' | 'completed' | 'failed' | 'cancelled' | 'interrupted';
export type DesignRunFailureCode = 'PROVIDER_TIMEOUT' | 'PROVIDER_RATE_LIMITED' | 'INVALID_MODEL_OUTPUT' | 'RENDER_FAILED' | 'CANCELLED';

// This intentionally contains no provider, prompt, artifact, or error payload.
export interface WorkflowEvent {
  runId: string;
  sequence: number;
  timestamp: string;
  stage: DesignRunStage;
  kind: DesignRunEventKind;
}

export interface DesignRun {
  id: string;
  projectId: string;
  userId: string;
  ticketId: string;
  traceId: string;
  status: DesignRunStatus;
  rejection: AgentRunRejectionScope | null;
  readonly events: readonly WorkflowEvent[];
  readonly cancelRequested: boolean;
  readonly persistenceStarted: boolean;
  readonly output: DesignRunOutput | null;
  readonly failureCode: DesignRunFailureCode | null;
}

/** The completed delivery reference is deliberately small and does not expose audit data. */
export interface DesignRunOutput {
  artifactId: string;
  revisionId: string;
}

export type DesignRunAuditDraft = Omit<AuditEventDraft, 'runId' | 'traceId' | 'spanId' | 'timestamp'> & {
  spanId?: string;
  timestamp?: number;
};

export type InputRejectionReason =
  | 'empty_prompt'
  | 'prompt_chars_exceeded'
  | 'prompt_bytes_exceeded'
  | 'attachments_not_supported'
  | 'unsupported_input';

export interface DesignRunStore {
  create(input: { projectId: string; userId: string; agentId: 'ppt'; action: 'generate'; ticketId?: string; traceId?: string }): {
    run: DesignRun;
    created: boolean;
    rejection: AgentRunRejectionScope | null;
  };
  createRejectedInput(input: {
    projectId: string;
    userId: string;
    ticketId?: string;
    traceId?: string;
    reason: InputRejectionReason;
    promptChars: number;
    promptBytes: number;
  }): { run: DesignRun; created: boolean; rejection: AgentRunRejectionScope | null };
  get(runId: string): DesignRun | null;
  getByTicket(input: { projectId: string; ticketId: string }): DesignRun | null;
  append(runId: string, draft: { stage: DesignRunStage; kind: DesignRunEventKind }): WorkflowEvent;
  auditPort(runId: string): AuditEventPort;
  appendAudit(runId: string, draft: DesignRunAuditDraft): AuditEvent;
  requestCancel(runId: string): DesignRun | null;
  beginPersistence(runId: string): boolean;
  subscribe(runId: string, listener: (event: WorkflowEvent) => void): (() => void) | null;
  reconcile(): number;
  cleanupTerminal(retentionDays?: number): { runs: number; events: number };
}

export function createDesignRunStore(
  db: SqliteDb,
  now: () => Date = () => new Date(),
  options: { auditSinks?: readonly AuditEventSink[] } = {},
): DesignRunStore {
  const subscribers = new Map<string, Set<(event: WorkflowEvent) => void>>();
  const timestamp = () => now().getTime();
  const createId = (prefix: string, length: number) => `${prefix}_${randomUUID().replace(/-/g, '').slice(0, length)}`;
  const auditPort = (runId: string): AuditEventPort => createAuditEventPort({
    persist(event) {
      if (event.runId !== runId) throw new Error('Audit run mismatch');
      return appendAgentRunAuditEvent(db, event);
    },
    sinks: options.auditSinks,
  });
  const appendAudit = (runId: string, draft: DesignRunAuditDraft): AuditEvent => {
    const run = getAgentRun(db, runId);
    if (!run) throw new Error('Design run not found');
    return auditPort(runId).record({
      ...draft,
      runId,
      traceId: run.traceId,
      spanId: draft.spanId ?? createId('sp', 16),
      timestamp: draft.timestamp ?? timestamp(),
    });
  };

  return {
    create(input) {
      const createdAt = timestamp();
      const result = createOrGetAgentRun(db, {
        id: createId('dr', 20),
        agentId: input.agentId,
        projectId: input.projectId,
        userId: input.userId,
        action: input.action,
        ticketId: input.ticketId ?? createId('dt', 20),
        traceId: input.traceId ?? createId('tr', 20),
        createdAt,
      });
      if (result.created && !result.rejection) {
        appendAudit(result.run.id, {
          category: 'lifecycle',
          eventName: 'lifecycle.created',
          decision: 'completed',
          metadata: { agentId: input.agentId, action: input.action },
        });
      }
      return { run: snapshot(db, result.run.id), created: result.created, rejection: result.rejection };
    },

    createRejectedInput(input) {
      const result = createOrGetRejectedAgentRun(db, {
        id: createId('dr', 20),
        agentId: 'ppt',
        projectId: input.projectId,
        userId: input.userId,
        action: 'generate',
        ticketId: input.ticketId ?? createId('dt', 20),
        traceId: input.traceId ?? createId('tr', 20),
        createdAt: timestamp(),
      });
      if (result.created) {
        appendAudit(result.run.id, {
          category: 'boundary',
          eventName: 'boundary.input.rejected',
          decision: 'rejected',
          metadata: {
            reason: input.reason,
            promptChars: input.promptChars,
            promptBytes: input.promptBytes,
          },
        });
      }
      return { run: snapshot(db, result.run.id), created: result.created, rejection: result.rejection };
    },

    get(runId) {
      return getAgentRun(db, runId) ? snapshot(db, runId) : null;
    },

    getByTicket(input) {
      const run = getAgentRunByTicket(db, { agentId: 'ppt', projectId: input.projectId, action: 'generate', ticketId: input.ticketId });
      return run ? snapshot(db, run.id) : null;
    },

    append(runId, draft) {
      const run = snapshot(db, runId);
      if (isTerminalStatus(run.status)) throw new Error('Cannot emit an event after a terminal design run event');
      const event: WorkflowEvent = {
        runId, sequence: run.events.length + 1, timestamp: now().toISOString(), stage: draft.stage, kind: draft.kind,
      };
      const status = statusFor(event, run.status);
      if (!appendAgentRunEvent(db, { runId, sequence: event.sequence, timestamp: Date.parse(event.timestamp), stage: event.stage, kind: event.kind, status })) {
        throw new Error('Cannot append design run event');
      }
      for (const listener of subscribers.get(runId) ?? []) listener(event);
      return event;
    },

    auditPort(runId) {
      if (!getAgentRun(db, runId)) throw new Error('Design run not found');
      return auditPort(runId);
    },

    appendAudit,

    requestCancel(runId) {
      const updated = requestAgentRunCancel(db, runId, timestamp());
      return updated ? snapshot(db, runId) : null;
    },

    beginPersistence(runId) {
      return beginAgentRunPersistence(db, runId, timestamp());
    },

    subscribe(runId, listener) {
      if (!getAgentRun(db, runId)) return null;
      const listeners = subscribers.get(runId) ?? new Set<(event: WorkflowEvent) => void>();
      listeners.add(listener);
      subscribers.set(runId, listeners);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) subscribers.delete(runId);
      };
    },

    reconcile() {
      return reconcileIncompleteAgentRuns(db, timestamp());
    },

    cleanupTerminal(retentionDays = AGENT_RUN_RETENTION_DAYS) {
      if (!Number.isInteger(retentionDays) || retentionDays < 1) throw new Error('Invalid agent run retention');
      return deleteTerminalAgentRunsBefore(db, timestamp() - retentionDays * 24 * 60 * 60 * 1000);
    },
  };
}

function snapshot(db: SqliteDb, runId: string): DesignRun {
  const run = getAgentRun(db, runId);
  if (!run) throw new Error('Design run not found');
  return {
    id: run.id, projectId: run.projectId, userId: run.userId, ticketId: run.ticketId, traceId: run.traceId,
    status: run.status, rejection: run.rejectionScope,
    events: listAgentRunEvents(db, runId).map((event) => ({
      runId: event.runId, sequence: event.sequence, timestamp: new Date(event.timestamp).toISOString(),
      stage: event.stage as DesignRunStage, kind: event.kind as DesignRunEventKind,
    })),
    cancelRequested: run.cancelRequested, persistenceStarted: run.persistenceStarted,
    output: readOutput(db, runId),
    failureCode: readFailureCode(db, runId),
  };
}

function readFailureCode(db: SqliteDb, runId: string): DesignRunFailureCode | null {
  const event = listAgentRunAuditEvents(db, runId)
    .filter((item) => item.eventName === 'lifecycle.failed' || item.eventName === 'lifecycle.cancelled')
    .at(-1);
  const code = event?.metadata?.reason;
  return code === 'PROVIDER_TIMEOUT' || code === 'PROVIDER_RATE_LIMITED' || code === 'INVALID_MODEL_OUTPUT'
    || code === 'RENDER_FAILED' || code === 'CANCELLED' ? code : null;
}

function readOutput(db: SqliteDb, runId: string): DesignRunOutput | null {
  const run = getAgentRun(db, runId);
  if (!run || run.status !== 'completed') return null;
  const persisted = listAgentRunAuditEvents(db, runId)
    .find((event) => event.eventName === 'artifact.persisted' && event.decision === 'completed');
  const metadata = persisted?.metadata;
  if (!metadata || typeof metadata.artifactId !== 'string' || typeof metadata.revisionId !== 'string') return null;
  const version = getArtifactVersion(db, metadata.revisionId);
  if (!version || version.projectId !== run.projectId || version.artifactId !== metadata.artifactId) return null;
  try {
    const snapshot = parsePptRevisionSnapshot(JSON.parse(version.snapshotJson));
    if (!snapshot || snapshot.artifactId !== metadata.artifactId) return null;
  } catch {
    return null;
  }
  return { artifactId: metadata.artifactId, revisionId: metadata.revisionId };
}

function statusFor(event: WorkflowEvent, current: DesignRunStatus): DesignRunStatus {
  if (event.stage === 'completed') return 'completed';
  if (event.stage === 'failed') return 'failed';
  if (event.stage === 'cancelled') return 'cancelled';
  if (event.stage === 'interrupted') return 'interrupted';
  return current === 'created' ? 'running' : current;
}

function isTerminalStatus(status: DesignRunStatus): boolean {
  return status === 'completed' || status === 'failed' || status === 'cancelled' || status === 'interrupted';
}
