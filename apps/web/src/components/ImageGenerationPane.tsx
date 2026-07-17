import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ImageSizeTier, MediaAspect, Project } from '@taolong/contracts';
import { cancelImageTask, generateImage, listImageTasks, waitImageTask, type ImageMediaTask } from '../api/media';
import { useI18n } from '../i18n';
import { patchProject } from '../state/projects';
import { randomUUID } from '../utils/uuid';

const ASPECTS: MediaAspect[] = ['1:1', '16:9', '9:16', '4:3', '3:4'];
const SIZE_TIERS: ImageSizeTier[] = ['1K', '2K', '4K'];

export function ImageGenerationPane({
  project,
  onProjectChange,
  onGenerated,
}: {
  project: Project;
  onProjectChange: (project: Project) => void;
  onGenerated: (fileName: string) => void;
}) {
  const { locale } = useI18n();
  const zh = locale.startsWith('zh');
  const [prompt, setPrompt] = useState(project.pendingPrompt ?? project.metadata?.promptTemplate?.prompt ?? '');
  const [aspect, setAspect] = useState<MediaAspect>(project.metadata?.imageAspect ?? '1:1');
  const [sizeTier, setSizeTier] = useState<ImageSizeTier>(project.metadata?.imageSizeTier ?? '1K');
  const [task, setTask] = useState<ImageMediaTask | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const openedTaskRef = useRef<string | null>(null);
  const active = submitting || task?.status === 'queued' || task?.status === 'running';

  const acceptTask = useCallback((next: ImageMediaTask | null) => {
    setTask(next);
    if (next?.status === 'done' && next.file?.name && openedTaskRef.current !== next.taskId) {
      openedTaskRef.current = next.taskId;
      onGenerated(next.file.name);
    }
  }, [onGenerated]);

  useEffect(() => {
    let cancelled = false;
    void listImageTasks(project.id).then((tasks) => {
      if (!cancelled) acceptTask(tasks[0] ?? null);
    }).catch((cause) => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause));
    });
    return () => { cancelled = true; };
  }, [acceptTask, project.id]);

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

  const persistDraft = useCallback(() => {
    const metadata = { ...project.metadata, kind: 'image' as const, imageModel: 'gpt-image-2', imageAspect: aspect, imageSizeTier: sizeTier };
    const next = { ...project, pendingPrompt: prompt, metadata, updatedAt: Date.now() };
    onProjectChange(next);
    void patchProject(project.id, { pendingPrompt: prompt, metadata }).catch(() => undefined);
  }, [aspect, onProjectChange, project, prompt, sizeTier]);

  const submit = async () => {
    if (!prompt.trim() || active) return;
    setSubmitting(true);
    setError(null);
    persistDraft();
    try {
      acceptTask(await generateImage(project.id, {
        prompt: prompt.trim(), aspect, sizeTier, clientRequestId: `image:${randomUUID()}`,
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setSubmitting(false);
    }
  };

  const statusLabel = useMemo(() => {
    if (submitting) return zh ? '正在创建任务' : 'Creating task';
    if (!task) return zh ? '等待生成' : 'Ready';
    if (task.billing?.state === 'refunded') return zh ? '已退款' : 'Refunded';
    const labels = zh
      ? { queued: '已排队', running: '正在生成', done: '已完成', failed: '生成失败', interrupted: '已中断' }
      : { queued: 'Queued', running: 'Generating', done: 'Completed', failed: 'Failed', interrupted: 'Interrupted' };
    return labels[task.status];
  }, [submitting, task, zh]);

  return (
    <section className="image-generation-pane" aria-label={zh ? '图片生成工作台' : 'Image generation workspace'}>
      <header className="image-generation-head">
        <div>
          <span className="image-generation-kicker">IMAGE / DIRECT GENERATION</span>
          <h2>{zh ? 'GPT Image 2 图片生成' : 'GPT Image 2 production'}</h2>
        </div>
        <span className={`image-generation-status is-${task?.status ?? 'ready'}`} aria-live="polite">
          {active ? <span className="image-generation-pulse" aria-hidden="true" /> : null}{statusLabel}
        </span>
      </header>
      <div className="image-generation-meta" aria-label={zh ? '生成设置' : 'Generation settings'}>
        <span>{zh ? '模型' : 'Model'} <strong>gpt-image-2</strong></span>
        <label>{zh ? '画幅' : 'Aspect'}
          <select value={aspect} disabled={active} onChange={(event) => setAspect(event.target.value as MediaAspect)} onBlur={persistDraft}>
            {ASPECTS.map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label>{zh ? '清晰度' : 'Resolution'}
          <select value={sizeTier} disabled={active} onChange={(event) => setSizeTier(event.target.value as ImageSizeTier)} onBlur={persistDraft}>
            {SIZE_TIERS.map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        {task?.billing ? (
          <span>{zh ? '规格' : 'Size'} <strong>{task.billing.sizeTier}</strong> · {task.billing.points} {zh ? '积分' : 'points'}</span>
        ) : null}
      </div>
      <label className="image-generation-prompt">
        <span>{zh ? '图片提示词' : 'Prompt'}</span>
        <textarea
          value={prompt}
          maxLength={12_000}
          disabled={active}
          onChange={(event) => setPrompt(event.target.value)}
          onBlur={persistDraft}
          placeholder={zh ? '描述希望生成的画面、构图、风格和细节……' : 'Describe the image, composition, style, and details…'}
        />
      </label>
      {active ? (
        <div className="image-generation-skeleton" aria-label={zh ? '图片正在生成' : 'Image generation in progress'}>
          <div /><div /><div />
          <p>{zh ? '上游模型正在生成真实图片。刷新或离开页面不会重复扣费，返回后可继续查看任务状态。' : 'The provider is generating the real image. Refreshing is safe and will not duplicate billing.'}</p>
        </div>
      ) : null}
      {task?.error ? <div className="image-generation-error" role="alert">{task.error.code ? `${task.error.code}: ` : ''}{task.error.message}</div> : null}
      {error ? <div className="image-generation-error" role="alert">{error}</div> : null}
      <footer className="image-generation-actions">
        <button type="button" className="primary" disabled={active || !prompt.trim()} onClick={() => void submit()}>
          {task?.status === 'done' ? (zh ? '再次生成' : 'Generate another image') : (zh ? '生成图片' : 'Generate image')}
        </button>
        {task && ['queued', 'running'].includes(task.status) ? (
          <button type="button" className="ghost" onClick={() => void cancelImageTask(task.taskId).then(acceptTask).catch((cause) => setError(cause instanceof Error ? cause.message : String(cause)))}>
            {zh ? '取消任务' : 'Cancel'}
          </button>
        ) : null}
        <button type="button" className="ghost" disabled={submitting} onClick={() => void listImageTasks(project.id).then((tasks) => acceptTask(tasks[0] ?? null)).catch((cause) => setError(cause instanceof Error ? cause.message : String(cause)))}>
          {zh ? '刷新状态' : 'Refresh status'}
        </button>
      </footer>
    </section>
  );
}
