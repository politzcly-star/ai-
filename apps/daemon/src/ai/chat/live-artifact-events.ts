type LiveArtifactSseAction = 'created' | 'updated' | 'deleted';
type LiveArtifactRefreshSsePhase = 'started' | 'succeeded' | 'failed';

interface LiveArtifactSsePayload {
  type: 'live_artifact';
  action: LiveArtifactSseAction;
  projectId: string;
  artifactId: string;
  title: string;
  refreshStatus?: string;
}

interface LiveArtifactRefreshSsePayload {
  type: 'live_artifact_refresh';
  phase: LiveArtifactRefreshSsePhase;
  projectId: string;
  artifactId: string;
  refreshId?: string;
  title?: string;
  refreshedSourceCount?: number;
  error?: string;
}

type DaemonAgentPayload =
  | LiveArtifactSsePayload
  | LiveArtifactRefreshSsePayload
  | Record<string, unknown>;

type ChatAgentEventSink = (payload: DaemonAgentPayload) => boolean | void;
type ProjectLiveArtifactEventSink = (
  payload: LiveArtifactSsePayload | LiveArtifactRefreshSsePayload,
) => void;

interface LiveArtifactGrant {
  projectId?: string | null;
  runId?: string | null;
}

interface LiveArtifactRecord {
  id?: string | null;
  projectId?: string | null;
  title?: string | null;
  refreshStatus?: string;
}

interface LiveArtifactRefreshInput {
  artifactId?: string | null;
  phase: LiveArtifactRefreshSsePhase;
  refreshId?: string;
  title?: string;
  refreshedSourceCount?: number;
  error?: string;
}

export const activeChatAgentEventSinks = new Map<string, ChatAgentEventSink>();
export const activeProjectEventSinks = new Map<
  string | null | undefined,
  Set<ProjectLiveArtifactEventSink>
>();

export function emitChatAgentEvent(
  runId: string,
  payload: DaemonAgentPayload,
): boolean | void {
  const sink = activeChatAgentEventSinks.get(runId);
  if (!sink) return false;
  return sink(payload);
}

export function emitLiveArtifactEvent(
  grant: LiveArtifactGrant,
  action: LiveArtifactSseAction,
  artifact: LiveArtifactRecord | null | undefined,
): boolean | void {
  if (!artifact?.id) return false;
  const payload = {
    type: 'live_artifact',
    action,
    projectId: artifact.projectId ?? grant.projectId,
    artifactId: artifact.id,
    title: artifact.title ?? artifact.id,
    refreshStatus: artifact.refreshStatus,
  } as LiveArtifactSsePayload;
  let emitted = emitProjectLiveArtifactEvent(payload.projectId, payload);
  if (grant?.runId) emitted = emitChatAgentEvent(grant.runId, payload) || emitted;
  return emitted;
}

export function emitLiveArtifactRefreshEvent(
  grant: LiveArtifactGrant,
  payload: LiveArtifactRefreshInput | null | undefined,
): boolean | void {
  if (!payload?.artifactId) return false;
  const event = {
    type: 'live_artifact_refresh',
    projectId: grant.projectId,
    ...payload,
  } as LiveArtifactRefreshSsePayload;
  let emitted = emitProjectLiveArtifactEvent(grant.projectId, event);
  if (grant?.runId) emitted = emitChatAgentEvent(grant.runId, event) || emitted;
  return emitted;
}

export function emitProjectLiveArtifactEvent(
  projectId: string | null | undefined,
  payload: LiveArtifactSsePayload | LiveArtifactRefreshSsePayload,
): boolean {
  const sinks = activeProjectEventSinks.get(projectId);
  if (!sinks || sinks.size === 0) return false;
  for (const sink of Array.from(sinks)) {
    try {
      sink(payload);
    } catch {
      sinks.delete(sink);
    }
  }
  if (sinks.size === 0) activeProjectEventSinks.delete(projectId);
  return true;
}
