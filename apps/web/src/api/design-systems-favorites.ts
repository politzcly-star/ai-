// Design system favorites & recent API client

import { authFetch } from './auth';

/** Fetch list of user's favorited design system IDs */
export async function getDSFavorites(): Promise<string[]> {
  try {
    const resp = await authFetch('/api/design-systems/favorites');
    if (!resp.ok) return [];
    const json = (await resp.json()) as { dsIds: string[] };
    return json.dsIds ?? [];
  } catch {
    return [];
  }
}

/** Add a design system to favorites */
export async function addDSFavorite(dsId: string): Promise<void> {
  await authFetch(`/api/design-systems/favorites/${encodeURIComponent(dsId)}`, {
    method: 'POST',
  });
}

/** Remove a design system from favorites */
export async function removeDSFavorite(dsId: string): Promise<void> {
  await authFetch(`/api/design-systems/favorites/${encodeURIComponent(dsId)}`, {
    method: 'DELETE',
  });
}

/** Toggle a design system's favorite state, returns new isFavorited */
export async function toggleDSFavorite(dsId: string, currentlyFavorited: boolean): Promise<boolean> {
  if (currentlyFavorited) {
    await removeDSFavorite(dsId);
    return false;
  } else {
    await addDSFavorite(dsId);
    return true;
  }
}

/** Fetch list of recently used design system IDs */
export async function getDSRecent(limit = 20): Promise<string[]> {
  try {
    const resp = await authFetch(`/api/design-systems/recent?limit=${limit}`);
    if (!resp.ok) return [];
    const json = (await resp.json()) as { dsIds: string[] };
    return json.dsIds ?? [];
  } catch {
    return [];
  }
}
