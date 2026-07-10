import { findMediaModel } from '../../media-models.js';
import {
  createGenerateMediaProvider,
  type GenerateMediaImplementation,
  type MediaGenerationInput,
  type MediaGenerationProvider,
  type MediaGenerationResult,
} from '../providers/media-provider.js';
import {
  createLifecycleWorkflowRunner,
  type WorkflowRunner,
} from './workflow-runner.js';

export interface MediaWorkflowInput extends MediaGenerationInput {}

export type MediaWorkflowResult = MediaGenerationResult;

export interface MediaWorkflowRunnerDeps {
  generate?: GenerateMediaImplementation;
  provider?: MediaGenerationProvider;
}

export function createMediaWorkflowRunner(
  deps: MediaWorkflowRunnerDeps = {},
): WorkflowRunner<MediaWorkflowInput, MediaWorkflowResult> {
  const provider = deps.provider ?? createGenerateMediaProvider(deps.generate);

  return createLifecycleWorkflowRunner<MediaWorkflowInput, MediaWorkflowResult>({
    execute: (input) => provider.generate(input),
    events: {
      started: (input) => {
        const modelDef = findMediaModel(input.model);
        return {
          name: 'media.workflow.started',
          severity: 'info',
          data: mediaWorkflowMetadata(input.surface, input.model, modelDef?.provider),
        };
      },
      completed: (_input, result) => ({
        name: 'media.workflow.completed',
        severity: 'info',
        data: mediaWorkflowMetadata(
          result.surface,
          result.model,
          result.providerId,
          result.kind,
        ),
      }),
      failed: (input, err) => {
        const modelDef = findMediaModel(input.model);
        const errorDetails = err as { status?: unknown; code?: unknown };
        return {
          name: 'media.workflow.failed',
          severity: 'error',
          data: {
            ...mediaWorkflowMetadata(input.surface, input.model, modelDef?.provider),
            message: err instanceof Error ? err.message : String(err),
            ...(typeof errorDetails.status === 'number' ? { status: errorDetails.status } : {}),
            ...(errorDetails.code ? { code: errorDetails.code } : {}),
          },
        };
      },
    },
  });
}

function mediaWorkflowMetadata(
  surface: string,
  model: string,
  providerId?: string,
  kind?: string,
): Record<string, unknown> {
  return {
    surface,
    model,
    ...(providerId ? { providerId } : {}),
    ...(kind ? { kind } : {}),
  };
}
