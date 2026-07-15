import type {
  PptArtifactSummary,
  PptDesignRunResponse,
  PptRevisionSummary,
  PptWorkflowEvent,
  PptCustomerVisualSystemId,
} from '@taolong/contracts';

import { authFetch } from './auth';

export type { PptArtifactSummary, PptCustomerVisualSystemId, PptDesignRunResponse, PptRevisionSummary, PptWorkflowEvent };

export class PptStudioApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'PptStudioApiError';
  }
}

export async function startPptDesignRun(projectId: string, prompt: string, ticketId: string, visualSystemId: PptCustomerVisualSystemId = 'clean-geometric'): Promise<PptDesignRunResponse> {
  return request(`/api/projects/${encodeURIComponent(projectId)}/design-runs`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ agentId: 'ppt', action: 'generate', prompt, ticketId, visualSystemId }),
  });
}

export async function getPptDesignRun(runId: string): Promise<PptDesignRunResponse> {
  return request(`/api/design-runs/${encodeURIComponent(runId)}`);
}

export async function cancelPptDesignRun(runId: string): Promise<PptDesignRunResponse> {
  return request(`/api/design-runs/${encodeURIComponent(runId)}/cancel`, { method: 'POST' });
}

export async function listPptArtifacts(projectId: string): Promise<PptArtifactSummary[]> {
  const result = await request<{ artifacts?: PptArtifactSummary[] }>(`/api/projects/${encodeURIComponent(projectId)}/ppt-artifacts`);
  return result.artifacts ?? [];
}

export async function listPptRevisions(projectId: string, artifactId: string): Promise<PptRevisionSummary[]> {
  const result = await request<{ revisions?: PptRevisionSummary[] }>(`/api/projects/${encodeURIComponent(projectId)}/ppt-artifacts/${encodeURIComponent(artifactId)}/revisions`);
  return result.revisions ?? [];
}

export async function revisePptSlide(projectId: string, artifactId: string, revisionId: string, slideId: string, instruction: string): Promise<{ artifact: { id: string; revisionId: string }; files: { pptx: { name: string }; preview: { name: string } } }> {
  return request(`/api/projects/${encodeURIComponent(projectId)}/ppt-artifacts/${encodeURIComponent(artifactId)}/revise`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ revisionId, slideId, instruction }),
  });
}

export async function rollbackPptRevision(projectId: string, artifactId: string, revisionId: string): Promise<{ artifact: { id: string; revisionId: string }; revision: PptRevisionSummary }> {
  return request(`/api/projects/${encodeURIComponent(projectId)}/ppt-artifacts/${encodeURIComponent(artifactId)}/revisions/${encodeURIComponent(revisionId)}/rollback`, { method: 'POST' });
}

export async function streamPptDesignRun(runId: string, onEvent: (event: PptWorkflowEvent) => void): Promise<void> {
  const response = await authFetch(`/api/design-runs/${encodeURIComponent(runId)}/events`);
  if (!response.ok || !response.body) throw await toError(response);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    buffer += decoder.decode(chunk.value, { stream: true });
    const entries = buffer.split('\n\n');
    buffer = entries.pop() ?? '';
    for (const entry of entries) {
      const line = entry.split('\n').find((value) => value.startsWith('data: '));
      if (!line) continue;
      try { onEvent(JSON.parse(line.slice(6)) as PptWorkflowEvent); } catch { /* malformed SSE is ignored */ }
    }
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await authFetch(path, init);
  if (!response.ok) throw await toError(response);
  return response.json() as Promise<T>;
}

async function toError(response: Response): Promise<PptStudioApiError> {
  const body = await response.json().catch(() => null) as { error?: { message?: unknown }; message?: unknown } | null;
  const candidate = body?.error?.message ?? body?.message;
  return new PptStudioApiError(typeof candidate === 'string' && candidate.trim() ? candidate.trim() : `请求失败（${response.status}）`, response.status);
}
