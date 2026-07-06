import { useEffect } from 'react';
import { useAuth } from '../state/auth';
import { navigate, useRoute } from '../router';
import type { AuthUser } from '../api/auth';

// Client-side guard for the (protected) route group. Today the only thing
// we actually enforce here is the admin-only boundary on /admin — the
// rest of the SPA shell intentionally remains visible to anonymous users
// (they can browse skills, examples, and design systems; Create / Recharge
// actions already trigger the LoginGate modal via `useAuth().triggerLogin`).
//
// We keep this guard centralized so that when the product later decides
// to force-login certain entry points, the change lives in one place
// rather than scattered across the (protected) tree.
//
// Note: we can't put this in middleware because production builds use
// `output: 'export'`, which doesn't run Next.js middleware.
export function useProtectedGuard(): void {
  const { user, initialized } = useAuth();
  const route = useRoute();

  useEffect(() => {
    if (!initialized) return;
    if (route.kind !== 'admin') return;
    if (user && (user as AuthUser).isAdmin) return;
    // Anonymous or non-admin visitor on /admin — bounce to home. The
    // home page is the right redirect target: a typo'd admin URL never
    // leaks the SPA shell, and a logged-in non-admin sees the marketing
    // page (consistent with a 404 to them).
    void navigate({ kind: 'home' }, { replace: true });
  }, [initialized, user, route.kind]);
}
