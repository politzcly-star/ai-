import {
  isTerminalWorkflowEvent,
  type WorkflowEvent,
  type WorkflowEventKind,
  type WorkflowEventPayload,
  type WorkflowEventSink,
  type WorkflowEventStage,
} from '../events/workflow-event.js';

export interface WorkflowEventDraft {
  stage: WorkflowEventStage;
  kind: WorkflowEventKind;
  payload?: WorkflowEventPayload;
}

export interface WorkflowEventEmitter {
  emit(draft: WorkflowEventDraft): Promise<WorkflowEvent>;
  hasTerminalEvent(): boolean;
}

export interface WorkflowEventEmitterOptions {
  runId: string;
  sink: WorkflowEventSink;
  now?: () => Date;
}

export function createWorkflowEventEmitter(options: WorkflowEventEmitterOptions): WorkflowEventEmitter {
  let sequence = 0;
  let terminalEventEmitted = false;

  return {
    async emit(draft: WorkflowEventDraft): Promise<WorkflowEvent> {
      if (terminalEventEmitted) {
        throw new Error('Cannot emit an event after a workflow terminal event');
      }

      const event: WorkflowEvent = {
        runId: options.runId,
        sequence: ++sequence,
        timestamp: (options.now?.() ?? new Date()).toISOString(),
        ...draft,
      };
      await options.sink(event);
      terminalEventEmitted = isTerminalWorkflowEvent(event);
      return event;
    },
    hasTerminalEvent: () => terminalEventEmitted,
  };
}
