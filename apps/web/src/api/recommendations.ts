// Recommendation API client

import { authFetch } from './auth';

export interface ScoredSkill {
  id: string;
  name: string;
  description: string;
  triggers: unknown[];
  mode: string;
  surface: string;
  craftRequires: string[];
  platform: string | null;
  scenario: string;
  previewType: string;
  designSystemRequired: boolean;
  defaultFor: string[];
  upstream: string | null;
  featured: number | null;
  fidelity: string | null;
  speakerNotes: boolean | null;
  animations: boolean | null;
  examplePrompt: string;
  aggregatesExamples: boolean;
  score: number;
  reason: 'history' | 'query' | 'popular' | 'combined';
  matchedKeywords: string[];
}

export interface ScoredDesignSystem {
  id: string;
  title: string;
  category: string;
  summary: string;
  swatches: string[];
  surface: string;
  score: number;
  reason: 'history' | 'query' | 'popular' | 'combined';
  matchedKeywords: string[];
}

export interface RecommendationsResponse {
  skills: ScoredSkill[];
  designSystems: ScoredDesignSystem[];
}

export interface RecordRecommendationParams {
  skillId?: string;
  dsId?: string;
  projectId?: string;
}

/**
 * Fetch personalized recommendations.
 * @param query Optional brief text to provide context-aware suggestions
 * @param limit Number of recommendations to return (default 5, max 20)
 */
export async function getRecommendations(
  query?: string,
  limit = 5,
): Promise<RecommendationsResponse> {
  const params = new URLSearchParams();
  if (query) {
    params.set('q', query);
  }
  params.set('limit', String(limit));

  const resp = await authFetch(`/api/recommendations?${params.toString()}`);
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<RecommendationsResponse>;
}

/**
 * Record skill or design system usage.
 * Call this when user starts a project with a skill or ds.
 */
export async function recordRecommendation(params: RecordRecommendationParams): Promise<{ success: boolean }> {
  const resp = await authFetch('/api/recommendations/record', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }
  return resp.json() as Promise<{ success: boolean }>;
}
