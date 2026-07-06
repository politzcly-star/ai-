// Global Search API client

import { authFetch } from './auth';

export interface SearchResult {
  id: string;
  type: 'project' | 'template' | 'skill' | 'artifact';
  name: string;
  description?: string;
  thumbnail?: string;
  category?: string;
  tags?: string[];
  updatedAt?: number;
}

export interface SearchResponse {
  query: string;
  results: {
    projects: SearchResult[];
    templates: SearchResult[];
    skills: SearchResult[];
    artifacts: SearchResult[];
  };
  total: {
    projects: number;
    templates: number;
    skills: number;
    artifacts: number;
  };
  pagination: {
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

export interface GlobalSearchOptions {
  types?: string[];
  limit?: number;
  offset?: number;
}

const RECENT_SEARCHES_KEY = 'globalSearch:recentSearches';
const MAX_RECENT_SEARCHES = 10;

export async function globalSearch(
  query: string,
  options: GlobalSearchOptions = {}
): Promise<SearchResponse> {
  const { types, limit = 20, offset = 0 } = options;

  const params = new URLSearchParams({
    q: query,
    limit: String(limit),
    offset: String(offset),
  });

  if (types && types.length > 0) {
    params.set('type', types.join(','));
  }

  const resp = await authFetch(`/api/search?${params.toString()}`);

  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }

  return resp.json() as Promise<SearchResponse>;
}

export async function rebuildSearchIndex(): Promise<{ success: boolean; message: string }> {
  const resp = await authFetch('/api/search/rebuild', {
    method: 'POST',
  });

  if (!resp.ok) {
    throw Object.assign(new Error(await resp.text()), { status: resp.status });
  }

  return resp.json() as Promise<{ success: boolean; message: string }>;
}

export async function getRecentSearches(): Promise<string[]> {
  try {
    const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

export async function addRecentSearch(query: string): Promise<void> {
  try {
    const searches = await getRecentSearches();
    const filtered = searches.filter((s) => s !== query);
    const updated = [query, ...filtered].slice(0, MAX_RECENT_SEARCHES);
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
  } catch {
    // localStorage unavailable
  }
}

export async function clearRecentSearches(): Promise<void> {
  try {
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // localStorage unavailable
  }
}

export async function removeRecentSearch(query: string): Promise<void> {
  try {
    const searches = await getRecentSearches();
    const filtered = searches.filter((s) => s !== query);
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(filtered));
  } catch {
    // localStorage unavailable
  }
}
