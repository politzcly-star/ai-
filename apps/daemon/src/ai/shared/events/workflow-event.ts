export type WorkflowEventStage =
  | 'created'
  | 'outline_planned'
  | 'rendered'
  | 'persisted'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type WorkflowEventKind = 'started' | 'completed' | 'failed' | 'cancelled';
export type WorkflowEventPayloadValue = string | number | boolean | null;
export type WorkflowEventPayload = Readonly<Record<string, WorkflowEventPayloadValue>>;

export interface WorkflowEvent {
  runId: string;
  sequence: number;
  timestamp: string;
  stage: WorkflowEventStage;
  kind: WorkflowEventKind;
  payload?: WorkflowEventPayload;
}

export type WorkflowEventSink = (event: WorkflowEvent) => unknown | Promise<unknown>;

export function isTerminalWorkflowEvent(event: WorkflowEvent): boolean {
  return event.stage === 'completed' || event.stage === 'failed' || event.stage === 'cancelled';
}
