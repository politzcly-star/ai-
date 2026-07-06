const BASE = '';

function getToken(): string | null {
  return localStorage.getItem('od:auth:token');
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  const token = getToken();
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

export interface BackupRecord {
  id: string;
  userId: string;
  projectId: string;
  filePath: string;
  fileSizeBytes: number;
  backupType: 'auto' | 'manual';
  status: 'pending' | 'completed' | 'failed';
  errorMessage: string | null;
  createdAt: number;
}

export interface BackupSchedule {
  id: string;
  userId: string;
  scheduleType: 'daily' | 'weekly' | 'monthly' | 'off';
  enabled: boolean;
  lastRunAt: number | null;
  nextRunAt: number | null;
  createdAt: number;
}

export interface ListBackupsResponse {
  backups: BackupRecord[];
  storageUsed: number;
}

export interface ListProjectBackupsResponse {
  backups: BackupRecord[];
}

export async function getBackupSchedule(): Promise<BackupSchedule | null> {
  return apiFetch<BackupSchedule | null>('/api/backup-schedule');
}

export async function updateBackupSchedule(scheduleType: 'daily' | 'weekly' | 'monthly' | 'off'): Promise<BackupSchedule> {
  return apiFetch<BackupSchedule>('/api/backup-schedule', {
    method: 'PUT',
    body: JSON.stringify({ scheduleType }),
  });
}

export async function listBackups(limit = 50, offset = 0): Promise<ListBackupsResponse> {
  return apiFetch<ListBackupsResponse>(`/api/backups?limit=${limit}&offset=${offset}`);
}

export async function listProjectBackups(projectId: string, limit = 50): Promise<ListProjectBackupsResponse> {
  return apiFetch<ListProjectBackupsResponse>(`/api/backups/projects/${encodeURIComponent(projectId)}?limit=${limit}`);
}

export async function getBackup(backupId: string): Promise<BackupRecord> {
  return apiFetch<BackupRecord>(`/api/backups/${encodeURIComponent(backupId)}`);
}

export async function createBackup(projectId: string): Promise<BackupRecord> {
  return apiFetch<BackupRecord>(`/api/backups/projects/${encodeURIComponent(projectId)}`, {
    method: 'POST',
  });
}

export async function restoreBackup(backupId: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/api/backups/${encodeURIComponent(backupId)}/restore`, {
    method: 'POST',
  });
}

export async function deleteBackup(backupId: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/api/backups/${encodeURIComponent(backupId)}`, {
    method: 'DELETE',
  });
}

export function getBackupDownloadUrl(backupId: string): string {
  const token = getToken();
  return `/api/backups/${encodeURIComponent(backupId)}/download${token ? `?token=${encodeURIComponent(token)}` : ''}`;
}
