import { authFetch } from '../../api/auth';

export async function retryWordGeneration(projectId: string): Promise<{
  preview: string;
  document: string;
  metadata: { kind: 'word'; wordGeneration?: { status: 'succeeded' | 'failed'; preview?: string; document?: string; error?: string } };
}> {
  const response = await authFetch(`/api/projects/${encodeURIComponent(projectId)}/word/generate`, { method: 'POST' });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    throw new Error(body?.error?.message ?? 'Word generation failed. Please retry.');
  }
  return response.json();
}
