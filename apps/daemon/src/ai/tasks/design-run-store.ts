import { randomUUID } from 'node:crypto';

import {
  appendAgentRunEvent,
  beginAgentRunPersistence,
  createOrGetAgentRun,
  getAgentRun,
  getAgentRunByTicket,
  listAgentRunEvents,
  reconcileIncompleteAgentRuns,
  requestAgentRunCancel,
  type AgentRunStatus,
  type SqliteDb,
} from '../../db.js';

export type DesignRunStage =
  | 'created' | 'brief_analyzed' | 'outline_planned' | 'slides_planned'
  | 'rendered' | 'quality_checked' | 'persisted' | 'completed' | 'failed' | 'cancelled' | 'interrupted';
export type DesignRunStatus = AgentRunStatus;
export type DesignRunEventKind = 'started' | 'completed' | 'failed' | 'cancelled' | 'interrupted';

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
  readonly events: readonly WorkflowEvent[];
  readonly cancelRequested: boolean;
  readonly persistenceStarted: boolean;
}

export interface DesignRunStore {
  create(input: { projectId: string; userId: string; agentId: 'ppt'; action: 'generate'; ticketId?: string; traceId?: string }): { run: DesignRun; created: boolean };
  get(runId: string): DesignRun | null;
  getByTicket(input: { projectId: string; ticketId: string }): DesignRun | null;
  append(runId: string, draft: { stage: DesignRunStage; kind: DesignRunEventKind }): WorkflowEvent;
  requestCancel(runId: string): DesignRun | null;
  beginPersistence(runId: string): boolean;
  subscribe(runId: string, listener: (event: WorkflowEvent) => void): (() => void) | null;
  reconcile(): number;
}

export function createDesignRunStore(db: SqliteDb, now: () => Date = () => new Date()): DesignRunStore {
  const subscribers = new Map<string, Set<(event: WorkflowEvent) => void>>();
  const timestamp = () => now().getTime();

  return {
    create(input) {
      const createdAt = timestamp();
      const result = createOrGetAgentRun(db, {
        id: `dr_${randomUUID().replace(/-/g, '').slice(0, 20)}`,
        agentId: input.agentId,
        projectId: input.projectId,
        userId: input.userId,
        action: input.action,
        ticketId: input.ticketId ?? `dt_${randomUUID().replace(/-/g, '').slice(0, 20)}`,
        traceId: input.traceId ?? `tr_${randomUUID().replace(/-/g, '').slice(0, 20)}`,
        createdAt,
      });
      return { run: snapshot(db, result.run.id), created: result.created };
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
  };
}

function snapshot(db: SqliteDb, runId: string): DesignRun {
  const run = getAgentRun(db, runId);
  if (!run) throw new Error('Design run not found');
  return {
    id: run.id, projectId: run.projectId, userId: run.userId, ticketId: run.ticketId, traceId: run.traceId, status: run.status,
    events: listAgentRunEvents(db, runId).map((event) => ({
      runId: event.runId, sequence: event.sequence, timestamp: new Date(event.timestamp).toISOString(),
      stage: event.stage as DesignRunStage, kind: event.kind as DesignRunEventKind,
    })),
    cancelRequested: run.cancelRequested, persistenceStarted: run.persistenceStarted,
  };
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
