export type Route =
  | { kind: 'home' }
  | { kind: 'projects' }
  | { kind: 'project'; projectId: string; fileName: string | null }
  | { kind: 'projectReview'; projectId: string }
  | { kind: 'showcase' }
  | { kind: 'admin'; section?: string }
  | { kind: 'notifications' };

export function parseRoute(pathname: string): Route {
  const parts = pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  if (parts.length === 0) return { kind: 'home' };
  if (parts[0] === 'projects') {
    if (!parts[1]) return { kind: 'projects' };
    const projectId = decodeURIComponent(parts[1]);
    if (parts[2] === 'review') {
      return { kind: 'projectReview', projectId };
    }
    if (parts[2] === 'files' && parts[3]) {
      return {
        kind: 'project',
        projectId,
        fileName: decodeURIComponent(parts.slice(3).join('/')),
      };
    }
    return { kind: 'project', projectId, fileName: null };
  }
  if (parts[0] === 'admin') {
    const section = parts[1] ?? undefined;
    return { kind: 'admin', section };
  }
  if (parts[0] === 'notifications') {
    return { kind: 'notifications' };
  }
  if (parts[0] === 'showcase') {
    return { kind: 'showcase' };
  }
  return { kind: 'home' };
}

export function buildPath(route: Route): string {
  if (route.kind === 'home') return '/';
  if (route.kind === 'projects') return '/projects';
  if (route.kind === 'projectReview') {
    return `/projects/${encodeURIComponent(route.projectId)}/review`;
  }
  if (route.kind === 'admin') {
    return route.section ? `/admin/${route.section}` : '/admin';
  }
  if (route.kind === 'notifications') {
    return '/notifications';
  }
  if (route.kind === 'showcase') {
    return '/showcase';
  }
  const id = encodeURIComponent(route.projectId);
  if (route.fileName) {
    const file = route.fileName
      .split('/')
      .map((s) => encodeURIComponent(s))
      .join('/');
    return `/projects/${id}/files/${file}`;
  }
  return `/projects/${id}`;
}

let currentRoute: Route = { kind: 'home' };
const subscribers = new Set<(route: Route) => void>();

export function getRoute(): Route {
  return currentRoute;
}

export function setRoute(route: Route): void {
  currentRoute = route;
  subscribers.forEach((fn) => fn(route));
}

export function subscribeRoute(fn: (route: Route) => void): () => void {
  fn(currentRoute);
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

export function navigate(route: Route, opts: { replace?: boolean } = {}): void {
  const target = buildPath(route);
  const current = window.location.pathname;
  // Always update the centralized route state so all subscribers (including
  // useRoute) receive the new value even when the URL is already correct
  // (avoids the early-return when target === current in pushState calls).
  setRoute(route);
  if (target === current) return;
  if (opts.replace) {
    window.history.replaceState(null, '', target);
  } else {
    window.history.pushState(null, '', target);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}

if (typeof window !== 'undefined') {
  setRoute(parseRoute(window.location.pathname));
}
