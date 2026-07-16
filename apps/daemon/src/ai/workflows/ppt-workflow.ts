import { createPptAgentDelivery, type PptAgentDelivery, type SlideSpecPlanner } from '../../ppt-agent.js';
import type { CustomerVisualSystemId } from '../ppt/types.js';

export interface PptWorkflowInput { prompt: string; projectName?: string | null; planner?: SlideSpecPlanner | null; visualSystemId?: CustomerVisualSystemId; signal?: AbortSignal; deadlineAt?: number; fallbackOnPlannerError?: boolean; }
export type PptWorkflowResult = PptAgentDelivery;
export interface PptWorkflowEvent { name: string; severity: 'info' | 'error'; data: Record<string, unknown>; }
export interface PptWorkflowRunner { run(input: PptWorkflowInput, options?: { eventSink?: (event: PptWorkflowEvent) => void }): Promise<PptWorkflowResult>; }
export interface PptWorkflowRunnerDeps { createDelivery?: (input: PptWorkflowInput) => Promise<PptAgentDelivery>; }

export function createPptWorkflowRunner(deps: PptWorkflowRunnerDeps = {}): PptWorkflowRunner {
  const createDelivery = deps.createDelivery ?? createPptAgentDelivery;
  return {
    async run(input, options = {}) {
      options.eventSink?.({ name: 'ppt.workflow.started', severity: 'info', data: { promptLength: input.prompt.length, hasPlanner: Boolean(input.planner) } });
      try {
        const delivery = await createDelivery(input);
        options.eventSink?.({ name: 'ppt.workflow.completed', severity: 'info', data: { slideCount: delivery.checks.slideCount, language: delivery.spec.language, modelEnhanced: delivery.modelEnhanced } });
        return delivery;
      } catch (error) {
        options.eventSink?.({ name: 'ppt.workflow.failed', severity: 'error', data: { message: error instanceof Error ? error.message : String(error) } });
        throw error;
      }
    },
  };
}
