/**
 * Low-points bus.
 *
 * Lets the AI chat pipeline tell the rest of the app that the current call
 * was rejected for lack of credits. Anywhere in the tree can subscribe; the
 * subscriber is expected to surface the LowPointsDialog and offer a recharge
 * CTA.
 *
 * Why a global bus instead of a context value:
 *   - The chat pipeline lives in providers/daemon.ts, not in the React tree
 *     that owns <App />'s state, so threading props through every callsite is
 *     a lot of churn for one observation.
 *   - There is exactly one observable outcome ("balance too low"), so a single
 *     topic is enough.
 *   - Keeping the trigger out of React state means the call site does not need
 *     to know which component renders the dialog.
 *
 * Detection is intentionally a substring match against the daemon's error
 * envelope because /api/runs POST does not return 402 (it returns 202 and the
 * SSE end event carries the failure). The daemon's error copy is stable:
 *   "积分不足，请充值后再试"  (zh-CN)
 *   "Insufficient points"      (en)
 */

type Listener = () => void;

const listeners = new Set<Listener>();

export function subscribeLowPoints(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyLowPoints(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch (err) {
      // A buggy subscriber must not break the AI pipeline. Log and move on.
      console.error('[lowPointsBus] subscriber threw:', err);
    }
  }
}

/**
 * Returns true when the error message looks like a "not enough credits"
 * rejection. We match both languages the daemon emits today; if the daemon
 * ever grows a stable error code (e.g. INSUFFICIENT_POINTS) this is the place
 * to switch to it.
 */
export function isLowPointsError(err: unknown): boolean {
  if (!err) return false;
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : '';
  if (!message) return false;
  return (
    message.includes('积分不足') ||
    message.toLowerCase().includes('insufficient points')
  );
}
