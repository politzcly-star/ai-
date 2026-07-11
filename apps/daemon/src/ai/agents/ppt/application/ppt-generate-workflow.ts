import type { WorkflowEventSink } from '../../../shared/events/workflow-event.js';
import { createWorkflowEventEmitter } from '../../../shared/runtime/workflow-runner.js';
import type {
  PptArtifactRef,
  PptDeckPlan,
  PptGenerateBrief,
  PptRenderedDeck,
} from '../domain/ppt-generate.js';

export interface WorkflowCancellationSignal {
  readonly cancelled: boolean;
}

export interface PptGeneratePlannerPort {
  plan(brief: PptGenerateBrief, signal: WorkflowCancellationSignal): Promise<PptDeckPlan>;
}

export interface PptGenerateRendererPort {
  render(plan: PptDeckPlan, signal: WorkflowCancellationSignal): Promise<PptRenderedDeck>;
}

export interface PptGenerateArtifactSinkPort {
  persist(deck: PptRenderedDeck, signal: WorkflowCancellationSignal): Promise<PptArtifactRef>;
}

export interface PptGenerateWorkflowPorts {
  planner: PptGeneratePlannerPort;
  renderer: PptGenerateRendererPort;
  artifactSink: PptGenerateArtifactSinkPort;
  eventSink: WorkflowEventSink;
  cancellation: WorkflowCancellationSignal;
  now?: () => Date;
}

export interface PptGenerateWorkflowInput {
  runId: string;
  brief: PptGenerateBrief;
}

export interface PptGenerateCompletedResult {
  status: 'completed';
  deck: PptRenderedDeck;
  artifact: PptArtifactRef;
}

export interface PptGenerateFailedResult {
  status: 'failed';
  error: { code: 'PPT_GENERATE_FAILED'; message: string };
}

export interface PptGenerateCancelledResult {
  status: 'cancelled';
}

export type PptGenerateWorkflowResult =
  | PptGenerateCompletedResult
  | PptGenerateFailedResult
  | PptGenerateCancelledResult;

export class PptGenerateWorkflow {
  constructor(private readonly ports: PptGenerateWorkflowPorts) {}

  async run(input: PptGenerateWorkflowInput): Promise<PptGenerateWorkflowResult> {
    const events = createWorkflowEventEmitter({
      runId: input.runId,
      sink: this.ports.eventSink,
      now: this.ports.now,
    });
    await events.emit({ stage: 'created', kind: 'started' });

    if (this.ports.cancellation.cancelled) return this.cancel(events);

    try {
      await events.emit({ stage: 'outline_planned', kind: 'started' });
      const plan = await this.ports.planner.plan(input.brief, this.ports.cancellation);
      if (this.ports.cancellation.cancelled) return this.cancel(events);
      await events.emit({ stage: 'outline_planned', kind: 'completed', payload: { slideCount: plan.slides.length } });

      await events.emit({ stage: 'rendered', kind: 'started' });
      const deck = await this.ports.renderer.render(plan, this.ports.cancellation);
      if (this.ports.cancellation.cancelled) return this.cancel(events);
      await events.emit({ stage: 'rendered', kind: 'completed', payload: { slideCount: deck.slideCount } });

      await events.emit({ stage: 'persisted', kind: 'started' });
      const artifact = await this.ports.artifactSink.persist(deck, this.ports.cancellation);
      if (this.ports.cancellation.cancelled) return this.cancel(events);
      await events.emit({ stage: 'persisted', kind: 'completed' });
      await events.emit({ stage: 'completed', kind: 'completed' });
      return { status: 'completed', deck, artifact };
    } catch (error) {
      await events.emit({
        stage: 'failed',
        kind: 'failed',
        payload: { message: error instanceof Error ? error.message : String(error) },
      });
      return {
        status: 'failed',
        error: {
          code: 'PPT_GENERATE_FAILED',
          message: error instanceof Error ? error.message : String(error),
        },
      };
    }
  }

  private async cancel(events: ReturnType<typeof createWorkflowEventEmitter>): Promise<PptGenerateCancelledResult> {
    if (!events.hasTerminalEvent()) {
      await events.emit({ stage: 'cancelled', kind: 'cancelled' });
    }
    return { status: 'cancelled' };
  }
}
