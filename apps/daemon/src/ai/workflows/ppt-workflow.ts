import {
  createPptAgentDelivery,
  type PptAgentDelivery,
  type SlideSpecPlanner,
} from '../../ppt-agent.js';
import {
  createLifecycleWorkflowRunner,
  type WorkflowRunner,
} from './workflow-runner.js';

export interface PptWorkflowInput {
  prompt: string;
  projectName?: string | null;
  planner?: SlideSpecPlanner | null;
}

export type PptWorkflowResult = PptAgentDelivery;

export interface PptWorkflowRunnerDeps {
  createDelivery?: (input: PptWorkflowInput) => Promise<PptAgentDelivery>;
}

export function createPptWorkflowRunner(
  deps: PptWorkflowRunnerDeps = {},
): WorkflowRunner<PptWorkflowInput, PptWorkflowResult> {
  const createDelivery = deps.createDelivery ?? createPptAgentDelivery;

  return createLifecycleWorkflowRunner<PptWorkflowInput, PptWorkflowResult>({
    execute: (input) => createDelivery(input),
    events: {
      started: (input) => ({
        name: 'ppt.workflow.started',
        severity: 'info',
        data: {
          promptLength: input.prompt.length,
          hasPlanner: Boolean(input.planner),
        },
      }),
      completed: (_input, delivery) => ({
        name: 'ppt.workflow.completed',
        severity: 'info',
        data: {
          slideCount: delivery.checks.slideCount,
          language: delivery.spec.language,
          modelEnhanced: delivery.modelEnhanced,
        },
      }),
      failed: (_input, err) => ({
        name: 'ppt.workflow.failed',
        severity: 'error',
        data: {
          message: err instanceof Error ? err.message : String(err),
        },
      }),
    },
  });
}
