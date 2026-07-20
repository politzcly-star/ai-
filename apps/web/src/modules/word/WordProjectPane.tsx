import { useState } from 'react';
import type { Project } from '../../types';
import { retryWordGeneration } from './api';

export function WordProjectPane({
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
  const generation = project.metadata?.wordGeneration;

  async function retry() {
    setRetrying(true);
    setError(null);
    try {
      const result = await retryWordGeneration(project.id);
      onProjectChange({ ...project, metadata: { ...project.metadata, ...result.metadata } });
      onOpenArtifact(result.preview);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Word generation failed. Please retry.');
    } finally {
      setRetrying(false);
    }
  }

  return (
    <section className="pane" data-testid="word-project-pane">
      <div className="chat-empty-state">
        <span className="chat-empty-title">{'Word \u6587\u6863'}</span>
        <p>{'\u5df2\u751f\u6210\u53ef\u5728\u5e94\u7528\u5185\u9884\u89c8\u7684 HTML\uff0c\u4ee5\u53ca\u53ef\u4e0b\u8f7d\u7684 DOCX \u6587\u6863\u3002'}</p>
        {generation?.status === 'failed' ? (
          <>
            <p role="alert">{generation.error ?? 'Word generation failed. Please retry.'}</p>
            <button type="button" className="primary" onClick={() => void retry()} disabled={retrying}>
              {retrying ? '\u6b63\u5728\u91cd\u8bd5\u2026' : '\u91cd\u8bd5\u751f\u6210 Word \u6587\u6863'}
            </button>
          </>
        ) : (
          <button type="button" className="primary" onClick={() => onOpenArtifact(generation?.preview ?? 'document.html')}>
            {'\u6253\u5f00\u6587\u6863\u9884\u89c8'}
          </button>
        )}
        {error ? <p role="alert">{error}</p> : null}
      </div>
    </section>
  );
}
