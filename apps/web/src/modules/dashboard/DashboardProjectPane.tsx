import { useState } from 'react';
import type { Project } from '../../types';
import { retryDashboardGeneration } from './api';

export function DashboardProjectPane({
  project,
  onProjectChange,
  onOpenArtifact,
}: {
  project: Project;
  onProjectChange: (project: Project) => void;
  onOpenArtifact: (name: string) => void;
}) {
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const generation = project.metadata?.dashboardGeneration;
  const artifact = generation?.artifact ?? 'dashboard.html';

  async function retry() {
    setRetrying(true);
    setError(null);
    try {
      const result = await retryDashboardGeneration(project.id);
      onProjectChange({ ...project, metadata: { ...project.metadata, ...result.metadata } });
      onOpenArtifact(result.artifact);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '仪表盘生成失败，请重试。');
    } finally {
      setRetrying(false);
    }
  }

  return (
    <section className="pane" data-testid="dashboard-project-pane">
      <div className="chat-empty-state">
        <span className="chat-empty-title">仪表盘 Beta</span>
        <p>此项目仅使用生成时内嵌的模拟数据，不连接数据库、API 或上传数据。</p>
        {generation?.status === 'failed' ? (
          <>
            <p role="alert">{generation.error ?? '仪表盘生成失败，请重试。'}</p>
            <button type="button" className="primary" onClick={() => void retry()} disabled={retrying}>
              {retrying ? '正在重试…' : '重试生成仪表盘'}
            </button>
          </>
        ) : (
          <button type="button" className="primary" onClick={() => onOpenArtifact(artifact)}>
            打开仪表盘预览
          </button>
        )}
        {error ? <p role="alert">{error}</p> : null}
      </div>
    </section>
  );
}
