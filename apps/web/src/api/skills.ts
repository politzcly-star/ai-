import { getToken as authGetToken } from './auth';

const BASE = '';

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  const token = authGetToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const resp = await fetch(`${BASE}${path}`, { ...options, headers });
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    const msg = (body as { error?: { message?: string } }).error?.message ?? resp.statusText;
    throw Object.assign(new Error(msg), { status: resp.status, code: (body as { error?: { code?: string } }).error?.code });
  }
  return resp.json() as Promise<T>;
}

export interface SkillFavorite {
  id: string;
  userId: string;
  skillId: string;
  createdAt: number;
}

export interface SkillUsage {
  id: string;
  userId: string;
  skillId: string;
  projectId: string | null;
  usedAt: number;
}

export async function getSkillFavorites(): Promise<string[]> {
  const data = await apiFetch<{ favorites: string[] }>('/api/skills/favorites');
  return data.favorites;
}

export async function addSkillFavorite(skillId: string): Promise<{ success: boolean; favorite?: SkillFavorite }> {
  const data = await apiFetch<{ success: boolean; favorite?: SkillFavorite }>(
    `/api/skills/favorites/${encodeURIComponent(skillId)}`,
    { method: 'POST' }
  );
  return data;
}

export async function removeSkillFavorite(skillId: string): Promise<{ success: boolean }> {
  const data = await apiFetch<{ success: boolean }>(
    `/api/skills/favorites/${encodeURIComponent(skillId)}`,
    { method: 'DELETE' }
  );
  return data;
}

export async function getRecentSkills(limit = 50): Promise<string[]> {
  const data = await apiFetch<{ recent: string[] }>(
    `/api/skills/recent?limit=${Math.min(limit, 100)}`
  );
  return data.recent;
}
