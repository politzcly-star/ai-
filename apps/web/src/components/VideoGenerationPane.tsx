import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Project } from '@taolong/contracts';
import {
  cancelImageTask,
  generateVideo,
  listImageTasks,
  waitImageTask,
  type ImageMediaTask,
} from '../api/media';
import { useT } from '../i18n';
import {
  LEGACY_HAPPYHORSE_CONTRACT_VERSION,
  VIDEO_CONTRACT_VERSION,
  getVideoModel,
  videoExpectedProviderCost,
  videoReservationPoints,
  type VideoAspect,
  type VideoLength,
  type VideoModel,
} from '../modules/video/definition';
import { randomUUID } from '../utils/uuid';

type VideoSettings = {
  model: VideoModel;
  prompt: string;
  aspect: VideoAspect;
  length: VideoLength;
};

type ErrorWithCode = Error & { code?: string };

const VIDEO_ERROR_KEYS = {
  VIDEO_PROVIDER_NOT_CONFIGURED: 'video.error.providerNotConfigured',
  VIDEO_PROVIDER_REQUIRED: 'video.error.providerRequired',
  VIDEO_PROJECT_REQUIRED: 'video.error.projectRequired',
  VIDEO_SURFACE_REQUIRED: 'video.error.surfaceRequired',
  INVALID_VIDEO_BETA_REQUEST: 'video.error.invalidRequest',
  VIDEO_REAL_ARTIFACT_REQUIRED: 'video.error.realArtifactRequired',
  LEGACY_VIDEO_BETA_READ_ONLY: 'video.error.legacyReadOnly',
} as const;

function localizeVideoError(
  cause: unknown,
  t: ReturnType<typeof useT>,
): string {
  const code = typeof cause === 'object' && cause != null && 'code' in cause
    && typeof (cause as ErrorWithCode).code === 'string'
    ? (cause as ErrorWithCode).code
    : undefined;
  const key = code ? VIDEO_ERROR_KEYS[code as keyof typeof VIDEO_ERROR_KEYS] : undefined;
  if (key) return t(key);
  return t('video.error.generic');
}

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
  const model = getVideoModel(metadata?.videoModel);
  if (
    !model
    || (metadata?.videoBetaContractVersion !== VIDEO_CONTRACT_VERSION
      && !(metadata?.videoBetaContractVersion === LEGACY_HAPPYHORSE_CONTRACT_VERSION
        && model.modelId === 'happyhorse-1.1-t2v'))
    || typeof metadata.videoPrompt !== 'string'
    || !metadata.videoPrompt.trim()
    || !(model.allowedAspects as readonly VideoAspect[]).includes(metadata.videoAspect as VideoAspect)
    || !(model.allowedLengthsSec as readonly number[]).includes(metadata.videoLength as VideoLength)
  ) return null;
  return {
    model,
    prompt: metadata.videoPrompt.trim(),
    aspect: metadata.videoAspect as VideoAspect,
    length: metadata.videoLength as VideoLength,
  };
}

function isLegacyVideoProject(project: Project): boolean {
  const metadata = project.metadata;
  return metadata?.videoBetaContractVersion === 1
    && metadata.videoModel === 'grok-imagine-video';
}

export function VideoGenerationPane({
  project,
  onGenerated,
}: {
  project: Project;
  onGenerated: (fileName: string) => void;
}) {
  const t = useT();
  const settings = useMemo(() => frozenSettings(project), [project]);
  const legacy = useMemo(() => isLegacyVideoProject(project), [project]);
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
      setError(localizeVideoError(cause, t));
    });
  }, [refresh, t]);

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
          if (!cancelled) setError(localizeVideoError(cause, t));
          return;
        }
      }
    };
    void poll();
    return () => { cancelled = true; };
  }, [acceptTask, t, task?.taskId, task?.status]);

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
      acceptTask(await generateVideo(project.id, {
        model: settings.model.modelId,
        resolution: settings.model.resolution,
        prompt: settings.prompt,
        aspect: settings.aspect,
        length: settings.length,
        clientRequestId,
      }));
    } catch (cause) {
      setError(localizeVideoError(cause, t));
    } finally {
      setSubmitting(false);
    }
  };

  const statusLabel = useMemo(() => {
    if (submitting) return t('video.statusCreating');
    if (!task) return t('video.statusReady');
    return {
      queued: t('video.statusQueued'),
      running: t('video.statusGenerating'),
      done: t('video.statusCompleted'),
      failed: t('video.statusFailed'),
      interrupted: t('video.statusInterrupted'),
    }[task.status];
  }, [submitting, t, task]);

  if (!settings) {
    return (
      <section className="video-generation-pane" aria-label={t('video.workspaceAria')} data-testid="video-generation-pane">
        <h2>{t('video.unavailableTitle')}</h2>
        <div className="image-generation-error" role="alert">
          {legacy ? t('video.error.legacyReadOnly') : t('video.invalidContract')}
        </div>
      </section>
    );
  }

  const retryBoundary = task?.status === 'failed' || task?.status === 'interrupted';
  const price = videoExpectedProviderCost(settings.model, settings.length);
  const points = videoReservationPoints(settings.model, settings.length);

  return (
    <section className="video-generation-pane" aria-label={t('video.workspaceAria')} data-testid="video-generation-pane">
      <header className="image-generation-head">
        <div>
          <span className="image-generation-kicker">{t('video.kicker')}</span>
          <h2>{settings.model.providerLabel}</h2>
        </div>
        <span className={`image-generation-status is-${task?.status ?? 'ready'}`} aria-live="polite">
          {active ? <span className="image-generation-pulse" aria-hidden="true" /> : null}{statusLabel}
        </span>
      </header>
      <div className="image-generation-meta" aria-label={t('video.metaFrozenSettings')}>
        <span>{t('video.metaModel')} <strong>{settings.model.modelId}</strong></span>
        <span>{t('video.metaResolution')} <strong>{settings.model.resolution}</strong></span>
        <span>{t('video.metaAspect')} <strong>{settings.aspect}</strong></span>
        <span>{t('video.metaLength')} <strong>{t('video.metaSeconds', { n: settings.length })}</strong></span>
        <span>{t('video.metaEstimatedProviderCost')} <strong>{price}</strong></span>
        <span>{t('video.metaPoints')} <strong>{t('video.metaPointsValue', { n: points })}</strong></span>
      </div>
      <label className="image-generation-prompt">
        <span>{t('video.frozenPrompt')}</span>
        <textarea value={settings.prompt} readOnly aria-readonly="true" />
      </label>
      {active ? (
        <div className="image-generation-skeleton" aria-label={t('video.progressAria')}>
          <div /><div /><div />
          <p>{t('video.progressMessage')}</p>
        </div>
      ) : null}
      {settings.model.pricing.kind === 'usage-cny' ? <p className="newproj-label-hint">预计积分按上限预留，成功后按实际 token 结算。</p> : null}
      {task?.error ? <div className="image-generation-error" role="alert">{localizeVideoError(task.error, t)}</div> : null}
      {error ? <div className="image-generation-error" role="alert">{error}</div> : null}
      {retryBoundary ? (
        <p className="video-generation-retry-boundary">{t('video.retryBoundary')}</p>
      ) : null}
      <footer className="image-generation-actions">
        <button type="button" className="primary" disabled={active} onClick={() => void submit()}>
          {task?.status === 'done'
            ? t('video.actionGenerateAnother')
            : retryBoundary
              ? t('video.actionRetry')
              : t('video.actionGenerate')}
        </button>
        {task && ['queued', 'running'].includes(task.status) ? (
          <button type="button" className="ghost" onClick={() => void cancelImageTask(task.taskId).then(acceptTask).catch((cause) => setError(localizeVideoError(cause, t)))}>
            {t('video.actionCancel')}
          </button>
        ) : null}
        <button type="button" className="ghost" disabled={submitting} onClick={() => void refresh().catch((cause) => setError(localizeVideoError(cause, t)))}>
          {t('video.actionRefresh')}
        </button>
      </footer>
    </section>
  );
}
