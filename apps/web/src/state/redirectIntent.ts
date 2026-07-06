/**
 * Redirect-intent module.
 *
 * Saves and retrieves the URL the user was on before opening the recharge dialog,
 * so we can redirect them back after a successful recharge.
 */

const STORAGE_KEY = 'od:redirect-after-recharge';

/**
 * Saves the current URL as the redirect target after recharge completes.
 */
export function saveRedirectIntent(url: string): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(STORAGE_KEY, url);
  } catch {
    // sessionStorage may be unavailable (private browsing, storage quota, etc.)
  }
}

/**
 * Retrieves and clears the saved redirect URL.
 * Returns null if nothing was saved.
 */
export function getRedirectIntent(): string | null {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const url = sessionStorage.getItem(STORAGE_KEY);
    if (url) {
      sessionStorage.removeItem(STORAGE_KEY);
    }
    return url;
  } catch {
    return null;
  }
}

/**
 * Clears any saved redirect intent without returning it.
 */
export function clearRedirectIntent(): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
