import { authFetch } from './auth';

// Types matching the backend API responses

export interface ArtifactVersion {
  id: string;
  versionNumber: number;
  source: 'comment-edit' | 'manual-edit';
  createdAt: string;
  createdBy: string;
  comment?: string;
  snapshot?: unknown;
  branchId?: string;
}

export interface ArtifactBranch {
  id: string;
  artifactId: string;
  parentVersionId?: string;
  name: string;
  createdBy: string;
  createdAt: number;
  isActive: boolean;
}

export interface ArtifactComment {
  id: string;
  artifactId: string;
  userId: string;
  content: string;
  positionX?: number;
  positionY?: number;
  resolved: boolean;
  createdAt: string;
  // Element targeting
  elementId?: string;
  elementSelector?: string;
  elementLabel?: string;
  elementRect?: { x: number; y: number; width: number; height: number };
  // AI response tracking
  aiResponded?: boolean;
  aiResponseAt?: string;
  editFailed?: boolean;
  editFailedReason?: string;
}

export interface ArtifactRating {
  rating: number;
  feedback?: string;
  createdAt: number;
}

export interface RollbackResult {
  success: boolean;
  newVersionId: string;
  newVersionNumber: number;
}

export interface InsertImageResult {
  success: boolean;
  versionId: string;
  versionNumber: number;
}

export interface MediaItem {
  id: string;
  name: string;
  url: string;
  size: number;
  width?: number;
  height?: number;
  createdAt: number;
  thumbnailUrl: string;
}

// ---------- artifact versions ----------

export async function getArtifactVersions(artifactId: string): Promise<{ versions: ArtifactVersion[] }> {
  const resp = await authFetch(`/api/artifacts/${artifactId}/versions`);
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ versions: ArtifactVersion[] }>;
}

export async function getArtifactVersion(
  artifactId: string,
  versionId: string,
): Promise<{ version: ArtifactVersion }> {
  const resp = await authFetch(`/api/artifacts/${artifactId}/versions/${versionId}`);
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ version: ArtifactVersion }>;
}

export async function rollbackArtifact(
  artifactId: string,
  versionId: string,
): Promise<RollbackResult> {
  const resp = await authFetch(`/api/artifacts/${artifactId}/rollback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ versionId }),
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<RollbackResult>;
}

// ---------- artifact comments ----------

export async function getArtifactComments(artifactId: string): Promise<{ comments: ArtifactComment[] }> {
  const resp = await authFetch(`/api/artifacts/${artifactId}/comments`);
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ comments: ArtifactComment[] }>;
}

export async function createArtifactComment(
  artifactId: string,
  content: string,
  positionX?: number,
  positionY?: number,
  elementId?: string,
  elementSelector?: string,
  elementLabel?: string,
  elementRect?: { x: number; y: number; width: number; height: number },
): Promise<{ comment: ArtifactComment }> {
  const resp = await authFetch(`/api/artifacts/${artifactId}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      content,
      positionX,
      positionY,
      elementId,
      elementSelector,
      elementLabel,
      elementRect,
    }),
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ comment: ArtifactComment }>;
}

export async function resolveArtifactComment(commentId: string, resolved: boolean): Promise<{ comment: ArtifactComment }> {
  const resp = await authFetch(`/api/comments/${commentId}/resolve`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resolved }),
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ comment: ArtifactComment }>;
}

export async function deleteArtifactComment(commentId: string): Promise<{ success: boolean }> {
  const resp = await authFetch(`/api/comments/${commentId}`, {
    method: 'DELETE',
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ success: boolean }>;
}

// ---------- artifact ratings ----------

export async function getArtifactRating(artifactId: string): Promise<{ rating: ArtifactRating } | { rating: null }> {
  const resp = await authFetch(`/api/artifacts/${artifactId}/rating`);
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ rating: ArtifactRating } | { rating: null }>;
}

export async function rateArtifact(
  artifactId: string,
  rating: number,
  feedback?: string,
): Promise<{ rating: ArtifactRating }> {
  const resp = await authFetch(`/api/artifacts/${artifactId}/rating`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rating, feedback }),
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ rating: ArtifactRating }>;
}

// ---------- artifact branches ----------

export async function getArtifactBranches(artifactId: string): Promise<{ branches: ArtifactBranch[] }> {
  const resp = await authFetch(`/api/artifacts/${artifactId}/branches`);
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ branches: ArtifactBranch[] }>;
}

export async function createArtifactBranch(
  artifactId: string,
  options?: {
    parentVersionId?: string;
    name?: string;
  },
): Promise<{ branch: ArtifactBranch }> {
  const resp = await authFetch(`/api/artifacts/${artifactId}/branches`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      parentVersionId: options?.parentVersionId,
      name: options?.name ?? 'New Branch',
    }),
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ branch: ArtifactBranch }>;
}

export async function updateArtifactBranch(
  artifactId: string,
  branchId: string,
  patch: {
    name?: string;
    isActive?: boolean;
  },
): Promise<{ branch: ArtifactBranch }> {
  const resp = await authFetch(`/api/artifacts/${artifactId}/branches/${branchId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ branch: ArtifactBranch }>;
}

export async function deleteArtifactBranch(artifactId: string, branchId: string): Promise<{ success: boolean }> {
  const resp = await authFetch(`/api/artifacts/${artifactId}/branches/${branchId}`, {
    method: 'DELETE',
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ success: boolean }>;
}

export async function getBranchVersions(artifactId: string, branchId: string): Promise<{ versions: ArtifactVersion[] }> {
  const resp = await authFetch(`/api/artifacts/${artifactId}/branches/${branchId}/versions`);
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ versions: ArtifactVersion[] }>;
}

// ---------- artifact image insertion ----------

export async function insertArtifactImage(
  artifactId: string,
  imageUrl: string,
  projectId: string,
  options?: {
    imageName?: string;
    positionX?: number;
    positionY?: number;
  },
): Promise<InsertImageResult> {
  const resp = await authFetch(`/api/artifacts/${artifactId}/insert-image`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageUrl,
      projectId,
      imageName: options?.imageName,
      positionX: options?.positionX,
      positionY: options?.positionY,
    }),
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<InsertImageResult>;
}

// ---------- project media ----------

export async function listProjectMedia(projectId: string): Promise<{ images: MediaItem[] }> {
  const resp = await authFetch(`/api/projects/${projectId}/media`);
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ images: MediaItem[] }>;
}

// ---------- quality score ----------

export interface QualityScore {
  overall: number;
  visual: number;
  structure: number;
  responsiveness: number;
  performance: number;
  accessibility: number;
  breakdown: {
    visual: { score: number; issues: string[] };
    structure: { score: number; issues: string[] };
    responsiveness: { score: number; issues: string[] };
    performance: { score: number; issues: string[] };
    accessibility: { score: number; issues: string[] };
  };
}

export interface QualityScoreResponse {
  score: QualityScore;
  cached?: boolean;
  refreshed?: boolean;
}

export async function getArtifactQualityScore(artifactId: string): Promise<QualityScoreResponse> {
  const resp = await authFetch(`/api/artifacts/${artifactId}/quality-score`);
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<QualityScoreResponse>;
}

export async function refreshArtifactQualityScore(artifactId: string): Promise<QualityScoreResponse> {
  const resp = await authFetch(`/api/artifacts/${artifactId}/quality-score/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<QualityScoreResponse>;
}
