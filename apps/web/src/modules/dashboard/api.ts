import { authFetch } from '../../api/auth';

export async function retryDashboardGeneration(projectId: string): Promise<{
  artifact: string;
  metadata: { kind: 'dashboard'; dashboardGeneration?: { status: 'succeeded' | 'failed'; artifact?: string; error?: string } };
}> {
  const response = await authFetch(`/api/projects/${encodeURIComponent(projectId)}/dashboard/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    throw new Error(body?.error?.message ?? '仪表盘生成失败，请重试。');
  }
  return response.json();
}
