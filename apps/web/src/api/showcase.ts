// Showcase API client

import { authFetch } from './auth';

export interface ShowcaseSubmission {
  id: string;
  userId: string;
  userName: string;
  projectId: string;
  artifactId: string | null;
  title: string;
  description: string;
  imageUrl: string | null;
  category?: string | null;
  status?: 'pending' | 'approved' | 'rejected';
  submittedAt?: number;
  reviewedAt?: number | null;
  approvedAt?: number | null;
}

export interface ListShowcaseResponse {
  submissions: ShowcaseSubmission[];
}

export interface GetShowcaseResponse {
  submission: ShowcaseSubmission;
}

export interface CreateShowcaseInput {
  projectId: string;
  artifactId?: string;
  title: string;
  description: string;
  imageUrl?: string;
}

export interface CreateShowcaseResponse {
  submission: ShowcaseSubmission;
}

/**
 * Fetch approved showcase submissions (public)
 */
export async function listShowcase(limit = 20, offset = 0): Promise<ListShowcaseResponse> {
  const resp = await fetch(`/api/showcase?limit=${limit}&offset=${offset}`);
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<ListShowcaseResponse>;
}

/**
 * Fetch a single showcase submission by ID (public)
 */
export async function getShowcase(id: string): Promise<GetShowcaseResponse> {
  const resp = await fetch(`/api/showcase/${encodeURIComponent(id)}`);
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<GetShowcaseResponse>;
}

/**
 * Submit a project to showcase (requires auth)
 */
export async function createShowcaseSubmission(input: CreateShowcaseInput): Promise<CreateShowcaseResponse> {
  const resp = await authFetch('/api/showcase', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<CreateShowcaseResponse>;
}

/**
 * Get current user's showcase submissions (requires auth)
 */
export async function getMyShowcaseSubmissions(): Promise<ListShowcaseResponse> {
  const resp = await authFetch('/api/showcase/my');
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<ListShowcaseResponse>;
}

/**
 * Admin: List pending showcase submissions
 */
export async function listPendingShowcaseSubmissions(): Promise<ListShowcaseResponse> {
  const resp = await authFetch('/api/admin/showcase/pending');
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<ListShowcaseResponse>;
}

/**
 * Admin: Approve a showcase submission
 */
export async function approveShowcaseSubmission(id: string): Promise<{ submission: { id: string; status: string } }> {
  const resp = await authFetch(`/api/admin/showcase/${encodeURIComponent(id)}/approve`, {
    method: 'PATCH',
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ submission: { id: string; status: string } }>;
}

/**
 * Admin: Reject a showcase submission
 */
export async function rejectShowcaseSubmission(id: string): Promise<{ submission: { id: string; status: string } }> {
  const resp = await authFetch(`/api/admin/showcase/${encodeURIComponent(id)}/reject`, {
    method: 'PATCH',
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ submission: { id: string; status: string } }>;
}
