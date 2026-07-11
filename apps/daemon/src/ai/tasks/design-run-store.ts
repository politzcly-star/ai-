import { randomUUID } from 'node:crypto';

export type DesignRunStage =
  | 'created'
  | 'brief_analyzed'
  | 'outline_planned'
  | 'slides_planned'
  | 'rendered'
  | 'quality_checked'
  | 'persisted'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type DesignRunStatus = 'created' | 'running' | 'completed' | 'failed' | 'cancelled';
export type DesignRunEventKind = 'started' | 'completed' | 'failed' | 'cancelled';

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
  status: DesignRunStatus;
  readonly events: readonly WorkflowEvent[];
  readonly cancelRequested: boolean;
  readonly persistenceStarted: boolean;
}

interface MutableDesignRun {
  id: string;
  projectId: string;
  userId: string;
  status: DesignRunStatus;
  events: WorkflowEvent[];
  cancelRequested: boolean;
  persistenceStarted: boolean;
  subscribers: Set<(event: WorkflowEvent) => void>;
}

export interface DesignRunStore {
  create(input: { projectId: string; userId: string }): DesignRun;
  get(runId: string): DesignRun | null;
  append(runId: string, draft: { stage: DesignRunStage; kind: DesignRunEventKind }): WorkflowEvent;
  requestCancel(runId: string): DesignRun | null;
  beginPersistence(runId: string): boolean;
  subscribe(runId: string, listener: (event: WorkflowEvent) => void): (() => void) | null;
}

export function createDesignRunStore(now: () => Date = () => new Date()): DesignRunStore {
  const runs = new Map<string, MutableDesignRun>();

  return {
    create({ projectId, userId }) {
      const run: MutableDesignRun = {
        id: `dr_${randomUUID().replace(/-/g, '').slice(0, 20)}`,
        projectId,
        userId,
        status: 'created',
        events: [],
        cancelRequested: false,
        persistenceStarted: false,
        subscribers: new Set(),
      };
      runs.set(run.id, run);
      return snapshot(run);
    },

    get(runId) {
      const run = runs.get(runId);
      return run ? snapshot(run) : null;
    },

    append(runId, draft) {
      const run = requireRun(runs, runId);
      if (isTerminalStatus(run.status)) throw new Error('Cannot emit an event after a terminal design run event');
      const event: WorkflowEvent = {
        runId,
        sequence: run.events.length + 1,
        timestamp: now().toISOString(),
        stage: draft.stage,
        kind: draft.kind,
      };
      run.events.push(event);
      if (event.stage === 'completed') run.status = 'completed';
      else if (event.stage === 'failed') run.status = 'failed';
      else if (event.stage === 'cancelled') run.status = 'cancelled';
      else if (run.status === 'created') run.status = 'running';
      for (const subscriber of run.subscribers) subscriber(event);
      return event;
    },

    requestCancel(runId) {
      const run = runs.get(runId);
      if (!run) return null;
      if (!isTerminalStatus(run.status) && !run.persistenceStarted) run.cancelRequested = true;
      return snapshot(run);
    },

    beginPersistence(runId) {
      const run = requireRun(runs, runId);
      if (run.cancelRequested || isTerminalStatus(run.status)) return false;
      run.persistenceStarted = true;
      return true;
    },

    subscribe(runId, listener) {
      const run = runs.get(runId);
      if (!run) return null;
      run.subscribers.add(listener);
      return () => run.subscribers.delete(listener);
    },
  };
}

function snapshot(run: MutableDesignRun): DesignRun {
  return {
    id: run.id,
    projectId: run.projectId,
    userId: run.userId,
    status: run.status,
    events: [...run.events],
    cancelRequested: run.cancelRequested,
    persistenceStarted: run.persistenceStarted,
  };
}

function requireRun(runs: Map<string, MutableDesignRun>, runId: string): MutableDesignRun {
  const run = runs.get(runId);
  if (!run) throw new Error('Design run not found');
  return run;
}

function isTerminalStatus(status: DesignRunStatus): boolean {
  return status === 'completed' || status === 'failed' || status === 'cancelled';
}
