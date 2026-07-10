import {
  buildDocumentPreview,
} from '../../document-preview.js';
import {
  createLifecycleWorkflowRunner,
  type WorkflowRunner,
} from './workflow-runner.js';

export interface DocumentPreviewWorkflowInput {
  file: {
    name: string;
    buffer: Buffer;
  };
}

export type DocumentPreviewWorkflowResult = Awaited<ReturnType<typeof buildDocumentPreview>>;

export interface DocumentPreviewWorkflowRunnerDeps {
  buildPreview?: (file: DocumentPreviewWorkflowInput['file']) => Promise<DocumentPreviewWorkflowResult>;
}

export function createDocumentPreviewWorkflowRunner(
  deps: DocumentPreviewWorkflowRunnerDeps = {},
): WorkflowRunner<DocumentPreviewWorkflowInput, DocumentPreviewWorkflowResult> {
  const buildPreview = deps.buildPreview ?? buildDocumentPreview;

  return createLifecycleWorkflowRunner<DocumentPreviewWorkflowInput, DocumentPreviewWorkflowResult>({
    execute: (input) => buildPreview(input.file),
    events: {
      started: (input) => ({
        name: 'document.preview.started',
        severity: 'info',
        data: documentPreviewMetadata(input),
      }),
      completed: (input, result) => ({
        name: 'document.preview.completed',
        severity: 'info',
        data: {
          ...documentPreviewMetadata(input),
          kind: result.kind,
        },
      }),
      failed: (input, err) => {
        const errorDetails = err as { statusCode?: unknown };
        return {
          name: 'document.preview.failed',
          severity: 'error',
          data: {
            ...documentPreviewMetadata(input),
            message: err instanceof Error ? err.message : String(err),
            ...(typeof errorDetails.statusCode === 'number'
              ? { statusCode: errorDetails.statusCode }
              : {}),
          },
        };
      },
    },
  });
}

function documentPreviewMetadata(
  input: DocumentPreviewWorkflowInput,
): Record<string, unknown> {
  return {
    fileName: input.file.name,
    bufferBytes: input.file.buffer.length,
  };
}
