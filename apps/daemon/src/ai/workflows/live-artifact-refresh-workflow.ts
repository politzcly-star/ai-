import { refreshLiveArtifact, type RefreshLiveArtifactResult } from '../../live-artifacts/refresh-service.js';

interface LiveArtifactRefreshScope {
  projectId?: string | null;
  runId?: string | null;
}

interface LiveArtifactRefreshPayload {
  phase: 'started' | 'succeeded' | 'failed';
  artifactId?: string | null;
  refreshId?: string;
  title?: string;
  refreshedSourceCount?: number;
  error?: string;
}

export type EmitLiveArtifactRefreshEvent = (
  scope: LiveArtifactRefreshScope,
  payload: LiveArtifactRefreshPayload | null | undefined,
) => boolean | void;

export interface RunLiveArtifactRefreshWorkflowOptions {
  projectsRoot: string;
  projectId: string;
  artifactId: string;
  eventScope: LiveArtifactRefreshScope;
  emitLiveArtifactRefreshEvent: EmitLiveArtifactRefreshEvent;
}

export async function runLiveArtifactRefreshWorkflow(
  options: RunLiveArtifactRefreshWorkflowOptions,
): Promise<RefreshLiveArtifactResult> {
  const {
    projectsRoot,
    projectId,
    artifactId,
    eventScope,
    emitLiveArtifactRefreshEvent,
  } = options;

  let result: RefreshLiveArtifactResult;
  try {
    result = await refreshLiveArtifact({
      projectsRoot,
      projectId,
      artifactId,
      onStarted: ({ refreshId }) => {
        emitLiveArtifactRefreshEvent(eventScope, { phase: 'started', artifactId, refreshId });
      },
    });
  } catch (refreshErr) {
    emitLiveArtifactRefreshEvent(eventScope, {
      phase: 'failed',
      artifactId,
      error: refreshErr instanceof Error ? refreshErr.message : String(refreshErr),
    });
    throw refreshErr;
  }

  emitLiveArtifactRefreshEvent(eventScope, {
    phase: 'succeeded',
    artifactId,
    refreshId: result.refresh.id,
    title: result.artifact.title,
    refreshedSourceCount: result.refresh.refreshedSourceCount,
  });
  return result;
}
