import type { ImageSizeTier, MediaAspect } from '@taolong/contracts';
import { authFetch } from './auth';
import { VIDEO_BETA } from '../modules/video/definition';

export type ImageMediaTaskStatus = 'queued' | 'running' | 'done' | 'failed' | 'interrupted';
export interface ImageMediaTask {
  taskId: string;
  status: ImageMediaTaskStatus;
  startedAt: number;
  endedAt?: number | null;
  surface?: string;
  model?: string;
  progress?: string[];
  nextSince?: number;
  file?: { name: string; mime?: string; size?: number; providerRequestId?: string };
  error?: { message: string; code?: string; status?: number };
  billing?: { state: 'reserved' | 'charged' | 'refunded'; points: number; sizeTier: ImageSizeTier };
  videoBeta?: {
    providerId: string;
    modelId: string;
    resolution: string;
    durationSec: 5 | 10 | 15;
    expectedProviderCostUsd: number;
    points: number;
    providerRequestId?: string;
  };
}

export async function generateImage(projectId: string, input: {
  prompt: string;
  aspect: MediaAspect;
  sizeTier: ImageSizeTier;
  clientRequestId: string;
  output?: string;
}): Promise<ImageMediaTask> {
  return request(`/api/projects/${encodeURIComponent(projectId)}/media/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ surface: 'image', model: 'gpt-image-2', ...input }),
  });
}

/**
 * Frozen Video Beta request. Keep this payload intentionally closed: the
 * daemon rejects extension fields for video projects so the UI cannot drift
 * from the creation-time contract.
 */
export async function generateVideo(projectId: string, input: {
  prompt: string;
  aspect: Extract<MediaAspect, '1:1' | '16:9' | '9:16'>;
  length: 5 | 10 | 15;
  clientRequestId: string;
}): Promise<ImageMediaTask> {
  return request(`/api/projects/${encodeURIComponent(projectId)}/media/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      surface: 'video',
      model: VIDEO_BETA.modelId,
      resolution: VIDEO_BETA.resolution,
      prompt: input.prompt,
      aspect: input.aspect,
      length: input.length,
      clientRequestId: input.clientRequestId,
    }),
  });
}

export async function listImageTasks(projectId: string): Promise<ImageMediaTask[]> {
  const response = await request<{ tasks?: ImageMediaTask[] }>(`/api/projects/${encodeURIComponent(projectId)}/media/tasks?includeDone=1`);
  return response.tasks ?? [];
}

export async function waitImageTask(taskId: string, since = 0): Promise<ImageMediaTask> {
  return request(`/api/media/tasks/${encodeURIComponent(taskId)}/wait`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ since, timeoutMs: 25_000 }),
  });
}

export async function cancelImageTask(taskId: string): Promise<ImageMediaTask> {
  return request(`/api/media/tasks/${encodeURIComponent(taskId)}/cancel`, { method: 'POST' });
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await authFetch(path, init);
  if (!response.ok) {
    const body = await response.json().catch(() => null) as {
      code?: string;
      error?: { code?: string; message?: string } | string;
    } | null;
    const message = typeof body?.error === 'string' ? body.error : body?.error?.message;
    const code = typeof body?.error === 'string' ? body?.code : body?.error?.code ?? body?.code;
    throw Object.assign(new Error(message || `Request failed (${response.status})`), {
      status: response.status,
      ...(code ? { code } : {}),
    });
  }
  return response.json() as Promise<T>;
}
