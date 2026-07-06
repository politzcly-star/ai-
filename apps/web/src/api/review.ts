import { authFetch } from './auth';

export type ReviewStatus = 'pending' | 'in_review' | 'approved' | 'rejected';
export type CollaboratorRole = 'owner' | 'reviewer' | 'viewer';

export interface ReviewData {
  id: string;
  projectId: string;
  userId: string;
  status: ReviewStatus;
  createdAt: number;
  updatedAt: number;
}

export interface ReviewCommentData {
  id: string;
  reviewId: string;
  userId: string;
  content: string;
  createdAt: number;
}

export interface CollaboratorData {
  id: string;
  projectId: string;
  userId: string;
  role: CollaboratorRole;
  createdAt: number;
  user?: {
    id: string;
    email: string;
    display_name?: string;
    avatar_url?: string;
  };
}

export interface ReviewResponse {
  review: ReviewData | null;
  canModify: boolean;
  hasLiked: boolean;
  likeCount: number;
  comments: ReviewCommentData[];
}

export interface CollaboratorsResponse {
  collaborators: CollaboratorData[];
}

// ---------- reviews ----------

export async function getReview(projectId: string): Promise<ReviewResponse> {
  const resp = await authFetch(`/api/projects/${encodeURIComponent(projectId)}/reviews`);
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<ReviewResponse>;
}

export async function createReview(projectId: string): Promise<{ review: ReviewData }> {
  const resp = await authFetch(`/api/projects/${encodeURIComponent(projectId)}/reviews`, {
    method: 'POST',
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ review: ReviewData }>;
}

export async function updateReviewStatus(
  reviewId: string,
  status: ReviewStatus,
): Promise<{ review: ReviewData }> {
  const resp = await authFetch(`/api/reviews/${encodeURIComponent(reviewId)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ review: ReviewData }>;
}

export async function addReviewComment(
  reviewId: string,
  content: string,
): Promise<{ comment: ReviewCommentData }> {
  const resp = await authFetch(`/api/reviews/${encodeURIComponent(reviewId)}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ comment: ReviewCommentData }>;
}

export async function deleteReviewComment(
  reviewId: string,
  commentId: string,
): Promise<{ success: boolean }> {
  const resp = await authFetch(
    `/api/reviews/${encodeURIComponent(reviewId)}/comments/${encodeURIComponent(commentId)}`,
    { method: 'DELETE' },
  );
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ success: boolean }>;
}

export async function toggleReviewLike(
  reviewId: string,
): Promise<{ liked: boolean; count: number }> {
  const resp = await authFetch(`/api/reviews/${encodeURIComponent(reviewId)}/like`, {
    method: 'POST',
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ liked: boolean; count: number }>;
}

// ---------- collaborators ----------

export async function getCollaborators(projectId: string): Promise<CollaboratorsResponse> {
  const resp = await authFetch(`/api/projects/${encodeURIComponent(projectId)}/collaborators`);
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<CollaboratorsResponse>;
}

export async function addCollaborator(
  projectId: string,
  email: string,
  role: CollaboratorRole = 'viewer',
): Promise<{ collaborator: CollaboratorData }> {
  const resp = await authFetch(`/api/projects/${encodeURIComponent(projectId)}/collaborators`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, role }),
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ collaborator: CollaboratorData }>;
}

export async function removeCollaborator(
  projectId: string,
  userId: string,
): Promise<{ success: boolean }> {
  const resp = await authFetch(
    `/api/projects/${encodeURIComponent(projectId)}/collaborators/${encodeURIComponent(userId)}`,
    { method: 'DELETE' },
  );
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ success: boolean }>;
}
