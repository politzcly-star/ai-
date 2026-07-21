import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Project } from '@taolong/contracts';
import {
  cancelImageTask,
  generateVideo,
  listImageTasks,
  waitImageTask,
  type ImageMediaTask,
} from '../api/media';
import { VIDEO_BETA, expectedVideoBetaProviderCostUsd, type VideoBetaAspect, type VideoBetaLength } from '../modules/video/definition';
import { randomUUID } from '../utils/uuid';

type VideoSettings = {
  prompt: string;
  aspect: VideoBetaAspect;
  length: VideoBetaLength;
};

// The shared media API exposes video completion as `succeeded`, while the
// pane's UI contract uses the common terminal label `done`. Normalize at this
// video-only boundary so polling, refresh and the completed-file handoff use
// one state vocabulary without changing image behavior.
function normalizeVideoTask(task: ImageMediaTask | null): ImageMediaTask | null {
  return task && (task.status as string) === 'succeeded'
    ? { ...task, status: 'done' }
    : task;
}

function frozenSettings(project: Project): VideoSettings | null {
  const metadata = project.metadata;
  if (
    metadata?.videoBetaContractVersion !== VIDEO_BETA.contractVersion
    || metadata.videoModel !== VIDEO_BETA.modelId
    || typeof metadata.videoPrompt !== 'string'
    || !metadata.videoPrompt.trim()
    || !VIDEO_BETA.allowedAspects.includes(metadata.videoAspect as VideoBetaAspect)
    || !VIDEO_BETA.allowedLengthsSec.includes(metadata.videoLength as VideoBetaLength)
  ) return null;
  return {
    prompt: metadata.videoPrompt.trim(),
    aspect: metadata.videoAspect as VideoBetaAspect,
    length: metadata.videoLength as VideoBetaLength,
  };
}

export function VideoGenerationPane({
  project,
  onGenerated,
}: {
  project: Project;
  onGenerated: (fileName: string) => void;
}) {
  const settings = useMemo(() => frozenSettings(project), [project]);
  const [task, setTask] = useState<ImageMediaTask | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const openedTaskRef = useRef<string | null>(null);
  // Retain an uncertain request key after a transport error. Repeating the
  // click is then a server-side idempotent retry, not a second charge.
  const requestIdRef = useRef<string | null>(null);
  const active = submitting || task?.status === 'queued' || task?.status === 'running';

  const acceptTask = useCallback((next: ImageMediaTask | null) => {
    const normalized = normalizeVideoTask(next);
    setTask(normalized);
    if (normalized?.status === 'done' && normalized.file?.name && openedTaskRef.current !== normalized.taskId) {
      openedTaskRef.current = normalized.taskId;
      onGenerated(normalized.file.name);
    }
  }, [onGenerated]);

  const refresh = useCallback(async () => {
    const tasks = await listImageTasks(project.id);
    acceptTask(tasks[0] ?? null);
  }, [acceptTask, project.id]);

  useEffect(() => {
    void refresh().catch((cause) => {
      setError(cause instanceof Error ? cause.message : String(cause));
    });
  }, [refresh]);

  useEffect(() => {
    if (!task || !['queued', 'running'].includes(task.status)) return;
    let cancelled = false;
    const poll = async () => {
      let since = task.nextSince ?? task.progress?.length ?? 0;
      while (!cancelled) {
        try {
          const next = await waitImageTask(task.taskId, since);
          if (cancelled) return;
          since = next.nextSince ?? since;
          acceptTask(next);
          if (!['queued', 'running'].includes(next.status)) return;
        } catch (cause) {
          if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause));
          return;
        }
      }
    };
    void poll();
    return () => { cancelled = true; };
  }, [acceptTask, task?.taskId, task?.status]);

  const submit = async () => {
    if (!settings || active) return;
    // A terminal task marks an intentional new run. An in-flight/error retry
    // instead keeps its key so the daemon can return the original task.
    if (task && !['queued', 'running'].includes(task.status)) requestIdRef.current = null;
    const clientRequestId = requestIdRef.current ?? `video:${randomUUID()}`;
    requestIdRef.current = clientRequestId;
    setSubmitting(true);
    setError(null);
    try {
      acceptTask(await generateVideo(project.id, { ...settings, clientRequestId }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setSubmitting(false);
    }
  };

  const statusLabel = useMemo(() => {
    if (submitting) return 'Creating task';
    if (!task) return 'Ready';
    return {
      queued: 'Queued', running: 'Generating', done: 'Completed', failed: 'Failed', interrupted: 'Interrupted',
    }[task.status];
  }, [submitting, task]);

  if (!settings) {
    return (
      <section className="video-generation-pane" aria-label="Video generation workspace">
        <h2>Video generation unavailable</h2>
        <div className="image-generation-error" role="alert">
          This project does not have a valid frozen Video Beta contract. Create a new Video Beta project to generate a video.
        </div>
      </section>
    );
  }

  const retryBoundary = task?.status === 'failed' || task?.status === 'interrupted';
  const price = expectedVideoBetaProviderCostUsd(settings.length);

  return (
    <section className="video-generation-pane" aria-label="Video generation workspace" data-testid="video-generation-pane">
      <header className="image-generation-head">
        <div>
          <span className="image-generation-kicker">VIDEO / DIRECT GENERATION</span>
          <h2>xAI grok-imagine-video</h2>
        </div>
        <span className={`image-generation-status is-${task?.status ?? 'ready'}`} aria-live="polite">
          {active ? <span className="image-generation-pulse" aria-hidden="true" /> : null}{statusLabel}
        </span>
      </header>
      <div className="image-generation-meta" aria-label="Frozen video settings">
        <span>Model <strong>{VIDEO_BETA.modelId}</strong></span>
        <span>Resolution <strong>{VIDEO_BETA.resolution}</strong></span>
        <span>Aspect <strong>{settings.aspect}</strong></span>
        <span>Length <strong>{settings.length} seconds</strong></span>
        <span>Estimated provider cost <strong>${price}</strong></span>
      </div>
      <label className="image-generation-prompt">
        <span>Frozen prompt</span>
        <textarea value={settings.prompt} readOnly aria-readonly="true" />
      </label>
      {active ? (
        <div className="image-generation-skeleton" aria-label="Video generation in progress">
          <div /><div /><div />
          <p>The provider is generating the video. Refreshing or returning later will not duplicate this task.</p>
        </div>
      ) : null}
      {task?.error ? <div className="image-generation-error" role="alert">{task.error.code ? `${task.error.code}: ` : ''}{task.error.message}</div> : null}
      {error ? <div className="image-generation-error" role="alert">{error}</div> : null}
      {retryBoundary ? (
        <p className="video-generation-retry-boundary">This task cannot be resumed. Retrying starts a new video generation and may use credits.</p>
      ) : null}
      <footer className="image-generation-actions">
        <button type="button" className="primary" disabled={active} onClick={() => void submit()}>
          {task?.status === 'done' ? 'Generate another video' : retryBoundary ? 'Retry video generation' : 'Generate video'}
        </button>
        {task && ['queued', 'running'].includes(task.status) ? (
          <button type="button" className="ghost" onClick={() => void cancelImageTask(task.taskId).then(acceptTask).catch((cause) => setError(cause instanceof Error ? cause.message : String(cause)))}>
            Cancel task
          </button>
        ) : null}
        <button type="button" className="ghost" disabled={submitting} onClick={() => void refresh().catch((cause) => setError(cause instanceof Error ? cause.message : String(cause)))}>
          Refresh status
        </button>
      </footer>
    </section>
  );
}
