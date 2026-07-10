export type WorkflowEventSeverity = 'debug' | 'info' | 'warn' | 'error';

export interface WorkflowEvent {
  name: string;
  at: string;
  severity?: WorkflowEventSeverity;
  data?: Record<string, unknown>;
}

export interface WorkflowArtifact {
  kind: string;
  name: string;
  contentType?: string;
  sizeBytes?: number;
  metadata?: Record<string, unknown>;
}

export interface WorkflowTaskResult {
  ok: boolean;
  code?: string;
  message?: string;
  metadata?: Record<string, unknown>;
}

export interface WorkflowResult<Result> {
  value: Result;
  events?: WorkflowEvent[];
  artifacts?: WorkflowArtifact[];
  task?: WorkflowTaskResult;
}

export interface WorkflowLogger {
  debug?: (message: string, data?: Record<string, unknown>) => void;
  info?: (message: string, data?: Record<string, unknown>) => void;
  warn?: (message: string, data?: Record<string, unknown>) => void;
  error?: (message: string, data?: Record<string, unknown>) => void;
}

export type WorkflowEventSink = (event: WorkflowEvent) => void | Promise<void>;
export type WorkflowArtifactSink = (artifact: WorkflowArtifact) => void | Promise<void>;

export interface WorkflowStatePort {
  get?: (key: string) => unknown | Promise<unknown>;
  set?: (key: string, value: unknown) => void | Promise<void>;
}

export interface WorkflowBillingPort {
  reserve?: (input: Record<string, unknown>) => Promise<WorkflowTaskResult>;
  consume?: (input: Record<string, unknown>) => Promise<WorkflowTaskResult>;
  release?: (input: Record<string, unknown>) => Promise<WorkflowTaskResult>;
}

export interface WorkflowRunContext {
  runId?: string;
  now?: () => Date;
  logger?: WorkflowLogger;
  eventSink?: WorkflowEventSink;
  artifactSink?: WorkflowArtifactSink;
  state?: WorkflowStatePort;
  billing?: WorkflowBillingPort;
}

export interface WorkflowRunner<Input, Result> {
  run(input: Input, context?: WorkflowRunContext): Promise<Result>;
}

export type WorkflowEventDraft = Omit<WorkflowEvent, 'at'> & { at?: string };

export interface WorkflowLifecycleRunnerConfig<Input, Result> {
  execute: (input: Input, context?: WorkflowRunContext) => Promise<Result>;
  events: {
    started: (input: Input) => WorkflowEventDraft;
    completed: (input: Input, result: Result) => WorkflowEventDraft;
    failed: (input: Input, error: unknown) => WorkflowEventDraft;
  };
}

export function createLifecycleWorkflowRunner<Input, Result>(
  config: WorkflowLifecycleRunnerConfig<Input, Result>,
): WorkflowRunner<Input, Result> {
  return {
    async run(input: Input, context?: WorkflowRunContext): Promise<Result> {
      await emitWorkflowEvent(context, config.events.started(input));

      try {
        const result = await config.execute(input, context);
        await emitWorkflowEvent(context, config.events.completed(input, result));
        return result;
      } catch (err) {
        await emitWorkflowEvent(context, config.events.failed(input, err));
        throw err;
      }
    },
  };
}

export async function emitWorkflowEvent(
  context: WorkflowRunContext | undefined,
  event: WorkflowEventDraft,
): Promise<WorkflowEvent> {
  const emitted: WorkflowEvent = {
    ...event,
    at: event.at ?? (context?.now?.() ?? new Date()).toISOString(),
  };
  await context?.eventSink?.(emitted);
  return emitted;
}
