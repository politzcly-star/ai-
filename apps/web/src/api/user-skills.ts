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

export interface UserSkillPrompts {
  system: string;
  user: string;
  followUp: string[];
}

export interface UserSkillParameter {
  name: string;
  type: 'text' | 'number' | 'select' | 'boolean';
  label: string;
  description?: string;
  defaultValue?: string | number | boolean;
  required?: boolean;
  options?: string[];
}

export interface UserSkillUiConfig {
  preferredLayout?: string;
  colorTheme?: string;
}

export interface UserSkill {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  icon: string | null;
  category: string | null;
  tags: string[];
  prompts: UserSkillPrompts;
  parameters: UserSkillParameter[];
  uiConfig: UserSkillUiConfig;
  isPublished: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CreateUserSkillInput {
  name: string;
  description?: string;
  icon?: string;
  category?: string;
  tags?: string[];
  prompts?: UserSkillPrompts;
  parameters?: UserSkillParameter[];
  uiConfig?: UserSkillUiConfig;
}

export interface UpdateUserSkillInput {
  name?: string;
  description?: string;
  icon?: string;
  category?: string;
  tags?: string[];
  prompts?: UserSkillPrompts;
  parameters?: UserSkillParameter[];
  uiConfig?: UserSkillUiConfig;
}

export async function listUserSkills(): Promise<UserSkill[]> {
  const data = await apiFetch<{ skills: UserSkill[] }>('/api/user-skills');
  return data.skills;
}

export async function getUserSkill(id: string): Promise<UserSkill> {
  const data = await apiFetch<{ skill: UserSkill }>(`/api/user-skills/${encodeURIComponent(id)}`);
  return data.skill;
}

export async function createUserSkill(input: CreateUserSkillInput): Promise<UserSkill> {
  const data = await apiFetch<{ skill: UserSkill }>('/api/user-skills', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.skill;
}

export async function updateUserSkill(id: string, input: UpdateUserSkillInput): Promise<UserSkill> {
  const data = await apiFetch<{ skill: UserSkill }>(`/api/user-skills/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return data.skill;
}

export async function deleteUserSkill(id: string): Promise<void> {
  await apiFetch<void>(`/api/user-skills/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function publishUserSkill(id: string): Promise<UserSkill> {
  const data = await apiFetch<{ skill: UserSkill }>(`/api/user-skills/${encodeURIComponent(id)}/publish`, {
    method: 'POST',
  });
  return data.skill;
}

export async function getPublicUserSkills(): Promise<UserSkill[]> {
  const data = await apiFetch<{ skills: UserSkill[] }>('/api/user-skills/community');
  return data.skills;
}
