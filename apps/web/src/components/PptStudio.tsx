import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { authFetch } from '../api/auth';
import {
  cancelPptDesignRun,
  getPptDesignRun,
  listPptArtifacts,
  listPptRevisions,
  revisePptSlide,
  rollbackPptRevision,
  startPptDesignRun,
  streamPptDesignRun,
  type PptArtifactSummary,
  type PptDesignRunResponse,
  type PptRevisionSummary,
  type PptWorkflowEvent,
  type PptCustomerVisualSystemId,
} from '../api/ppt-studio';

type StudioStatus = 'idle' | 'starting' | 'running' | 'completed' | 'failed' | 'cancelled' | 'interrupted';

export function PptStudio({ projectId, onDeckChanged }: { projectId: string; onDeckChanged: () => void }) {
  const [prompt, setPrompt] = useState('');
  const [visualSystemId, setVisualSystemId] = useState<PptCustomerVisualSystemId>('clean-geometric');
  const [status, setStatus] = useState<StudioStatus>('idle');
  const [run, setRun] = useState<PptDesignRunResponse | null>(null);
  const [events, setEvents] = useState<PptWorkflowEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [artifacts, setArtifacts] = useState<PptArtifactSummary[]>([]);
  const [artifactId, setArtifactId] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<PptRevisionSummary[]>([]);
  const [revision, setRevision] = useState<PptRevisionSummary | null>(null);
  const [slideId, setSlideId] = useState<string | null>(null);
  const [instruction, setInstruction] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const [mutating, setMutating] = useState(false);

  const loadArtifacts = useCallback(async (preferredArtifactId?: string, preferredRevisionId?: string) => {
    const next = await listPptArtifacts(projectId);
    setArtifacts(next);
    const artifact = next.find((item) => item.id === preferredArtifactId) ?? next[0] ?? null;
    setArtifactId(artifact?.id ?? null);
    if (!artifact) {
      setRevisions([]); setRevision(null); return;
    }
    const nextRevisions = await listPptRevisions(projectId, artifact.id);
    setRevisions(nextRevisions);
    const selected = nextRevisions.find((item) => item.id === preferredRevisionId) ?? nextRevisions[0] ?? null;
    setRevision(selected);
    setSlideId((current) => selected?.slideIds.includes(current ?? '') ? current : selected?.slideIds[0] ?? null);
  }, [projectId]);

  useEffect(() => { void loadArtifacts().catch((cause: unknown) => setError(messageOf(cause))); }, [loadArtifacts]);

  useEffect(() => {
    if (!revision) { setPreview(null); return; }
    let disposed = false;
    void (async () => {
      const response = await authFetch(`/api/projects/${encodeURIComponent(projectId)}/files/${encodeURIComponent(revision.files.preview)}`);
      if (!response.ok) throw new Error(`预览文件不可用（${response.status}）`);
      const html = await response.text();
      if (!disposed) setPreview(html);
    })().catch((cause: unknown) => !disposed && setError(messageOf(cause)));
    return () => { disposed = true; };
  }, [projectId, revision]);

  const start = useCallback(async () => {
    const trimmed = prompt.trim();
    if (!trimmed || status === 'starting' || status === 'running') return;
    setError(null); setEvents([]); setStatus('starting');
    let runId: string | null = null;
    try {
      const created = await startPptDesignRun(projectId, trimmed, `studio_${globalThis.crypto.randomUUID()}`, visualSystemId);
      runId = created.runId;
      setRun(created); setStatus(normalizeStatus(created.status));
      await streamPptDesignRun(created.runId, (event) => {
        setEvents((previous) => previous.some((item) => item.sequence === event.sequence) ? previous : [...previous, event]);
        setStatus(isTerminalStatus(event.stage) ? normalizeStatus(event.stage) : 'running');
      });
      const final = await getPptDesignRun(created.runId);
      setRun(final); setStatus(normalizeStatus(final.status));
      if (final.output) {
        await loadArtifacts(final.output.artifactId, final.output.revisionId);
        onDeckChanged();
      }
    } catch (cause) {
      if (!runId) {
        setError(messageOf(cause));
        setStatus('failed');
        return;
      }
      try {
        const current = await getPptDesignRun(runId);
        setRun(current); setStatus(normalizeStatus(current.status));
        if (current.output) {
          await loadArtifacts(current.output.artifactId, current.output.revisionId);
          onDeckChanged();
        }
        setError(messageOf(cause));
      } catch (refreshCause) {
        setError(`连接状态未知：${messageOf(refreshCause)}`);
        setStatus((current) => current === 'starting' || current === 'running' ? current : 'running');
      }
    }
  }, [loadArtifacts, onDeckChanged, projectId, prompt, status, visualSystemId]);

  const cancel = useCallback(async () => {
    if (!run || (status !== 'starting' && status !== 'running')) return;
    setError(null);
    try {
      const updated = await cancelPptDesignRun(run.runId);
      setRun(updated); setStatus(normalizeStatus(updated.status));
    } catch (cause) { setError(messageOf(cause)); }
  }, [run, status]);

  const selectArtifact = useCallback(async (nextId: string) => {
    setError(null); setArtifactId(nextId);
    try {
      const nextRevisions = await listPptRevisions(projectId, nextId);
      setRevisions(nextRevisions);
      const selected = nextRevisions[0] ?? null;
      setRevision(selected); setSlideId(selected?.slideIds[0] ?? null);
    } catch (cause) { setError(messageOf(cause)); }
  }, [projectId]);

  const revise = useCallback(async () => {
    if (!artifactId || !revision || !slideId || !instruction.trim() || mutating) return;
    setMutating(true); setError(null);
    try {
      const result = await revisePptSlide(projectId, artifactId, revision.id, slideId, instruction.trim());
      setInstruction('');
      await loadArtifacts(result.artifact.id, result.artifact.revisionId);
      onDeckChanged();
    } catch (cause) { setError(messageOf(cause)); } finally { setMutating(false); }
  }, [artifactId, instruction, loadArtifacts, mutating, onDeckChanged, projectId, revision, slideId]);

  const rollback = useCallback(async (revisionId: string) => {
    if (!artifactId || mutating) return;
    setMutating(true); setError(null);
    try {
      const result = await rollbackPptRevision(projectId, artifactId, revisionId);
      await loadArtifacts(result.artifact.id, result.artifact.revisionId);
      onDeckChanged();
    } catch (cause) { setError(messageOf(cause)); } finally { setMutating(false); }
  }, [artifactId, loadArtifacts, mutating, onDeckChanged, projectId]);

  const currentStage = events.at(-1)?.stage ?? (run ? run.status : '待命');
  const canEdit = Boolean(artifactId && revision && slideId && instruction.trim()) && !mutating;
  const summary = useMemo(() => `${revision?.slideIds.length ?? 0} 页 · ${revisions.length} 个版本`, [revision, revisions]);

  return <section className="ppt-studio" aria-label="PPT Studio">
    {status === 'starting' ? <button type="button" className="ppt-studio-quiet" aria-label="Cancel PPT design run" onClick={() => void cancel()}>取消本次运行</button> : null}
    <div className="ppt-studio-head">
      <div><p className="ppt-studio-kicker">PPT STUDIO / 审阅台</p><h2>从构思到页级修订</h2></div>
      <output className={`ppt-studio-status is-${status}`} aria-live="polite">{statusLabel(status, currentStage)}</output>
    </div>
    <div className="ppt-studio-create">
      <label htmlFor="ppt-studio-prompt">演示主题</label>
      <textarea id="ppt-studio-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="例如：为新产品发布准备 10 页中文路演稿，强调市场机会和落地路径" disabled={status === 'starting' || status === 'running'} />
      <fieldset className="ppt-studio-style"><legend>视觉系统</legend><label><input type="radio" name="ppt-visual-system" value="clean-geometric" checked={visualSystemId === 'clean-geometric'} onChange={() => setVisualSystemId('clean-geometric')} disabled={status === 'starting' || status === 'running'} /><span><strong>Clean Geometric</strong><small>通用商业 · 默认</small></span></label><label><input type="radio" name="ppt-visual-system" value="executive-editorial" checked={visualSystemId === 'executive-editorial'} onChange={() => setVisualSystemId('executive-editorial')} disabled={status === 'starting' || status === 'running'} /><span><strong>Executive Editorial</strong><small>观点与决策叙事</small></span></label></fieldset>
      <div className="ppt-studio-actions"><button type="button" onClick={() => void start()} disabled={!prompt.trim() || status === 'starting' || status === 'running'}>开始设计</button>{status === 'running' ? <button type="button" className="ppt-studio-quiet" onClick={() => void cancel()}>取消本次运行</button> : null}{status === 'failed' || status === 'cancelled' ? <button type="button" className="ppt-studio-quiet" onClick={() => void start()} disabled={!prompt.trim()}>重试</button> : null}</div>
      {events.length > 0 ? <ol className="ppt-studio-timeline" aria-label="设计进度">{events.map((event) => <li key={event.sequence}>{stageLabel(event.stage)}</li>)}</ol> : null}
    </div>
    {error ? <p className="ppt-studio-error" role="alert">{error}</p> : null}
    <div className="ppt-studio-workbench">
      <aside className="ppt-studio-rail" aria-label="PPT 文档和缩略页">
        <label>演示文稿<select value={artifactId ?? ''} onChange={(event) => void selectArtifact(event.target.value)} disabled={artifacts.length === 0}>{artifacts.length === 0 ? <option value="">暂无已完成演示</option> : artifacts.map((artifact) => <option value={artifact.id} key={artifact.id}>{artifact.id.slice(-8)}</option>)}</select></label>
        {revision?.slideIds.map((id, index) => <button type="button" key={id} className={id === slideId ? 'is-selected' : ''} onClick={() => setSlideId(id)} aria-pressed={id === slideId}><span>{String(index + 1).padStart(2, '0')}</span><small>{id}</small></button>)}
      </aside>
      <div className="ppt-studio-preview"><div className="ppt-studio-preview-bar"><strong>{slideId ? `第 ${(revision?.slideIds.indexOf(slideId) ?? 0) + 1} 页` : '预览'}</strong><span>{summary}</span></div>{preview ? <iframe title="PPT 预览文件" sandbox="" srcDoc={preview} /> : <div className="ppt-studio-empty">完成一次设计后，预览将在这里出现。</div>}</div>
      <aside className="ppt-studio-inspector"><h3>页级修订</h3><p>选中缩略页后，用自然语言说明需要调整的内容。</p><textarea value={instruction} onChange={(event) => setInstruction(event.target.value)} placeholder="例如：把本页改为三栏对比，并压缩正文" disabled={!revision || mutating} /><button type="button" onClick={() => void revise()} disabled={!canEdit}>{mutating ? '正在提交…' : '应用到当前页'}</button><h3>版本记录</h3><ol className="ppt-studio-versions">{revisions.map((item) => <li key={item.id} className={item.id === revision?.id ? 'is-current' : ''}><button type="button" onClick={() => { setRevision(item); setSlideId(item.slideIds[0] ?? null); }}>{`v${item.versionNumber}`}</button><time>{new Date(item.createdAt).toLocaleString('zh-CN')}</time>{item.id !== revision?.id ? <button type="button" className="ppt-studio-quiet" onClick={() => void rollback(item.id)} disabled={mutating}>回滚到此版</button> : <span>当前</span>}</li>)}</ol></aside>
    </div>
  </section>;
}

function normalizeStatus(value: string): StudioStatus { return value === 'created' ? 'starting' : (['running', 'completed', 'failed', 'cancelled', 'interrupted'].includes(value) ? value : 'idle') as StudioStatus; }
function isTerminalStatus(value: string): boolean { return value === 'completed' || value === 'failed' || value === 'cancelled' || value === 'interrupted'; }
function messageOf(cause: unknown): string { return cause instanceof Error ? cause.message : 'PPT Studio 请求失败。'; }
function statusLabel(status: StudioStatus, stage: string): string { if (status === 'running' || status === 'starting') return `进行中 · ${stageLabel(stage)}`; return ({ idle: '待命', completed: '已完成', failed: '未完成', cancelled: '已取消', interrupted: '已中断' } as const)[status] ?? '进行中'; }
function stageLabel(value: string): string { return ({ created: '已创建', brief_analyzed: '解析简报', outline_planned: '规划大纲', slides_planned: '编排页面', rendered: '渲染演示', quality_checked: '质量检查', persisted: '保存文件', completed: '已完成', failed: '失败', cancelled: '已取消', interrupted: '已中断' } as Record<string, string>)[value] ?? value; }
