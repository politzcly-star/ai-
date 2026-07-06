// Tiny URL router. We avoid pulling in react-router for two reasons:
// the surface area we need is small (three routes, plain pushState), and
// we want a single source of truth for "what file is open" — encoding
// that in the URL is the simplest way to make it deep-linkable.

import { useEffect, useState } from 'react';
import { subscribeRoute, getRoute, type Route } from './state/routeStore';

export { navigate, buildPath, parseRoute, setRoute, subscribeRoute, getRoute } from './state/routeStore';
export type { Route };

// useRoute subscribes to the centralized routeStore so that both
// internal navigation calls and SPAClientPage.setRoute() keep it in sync.
export function useRoute(): Route {
  const [route, setRouteVal] = useState<Route>(getRoute());

  useEffect(() => {
    return subscribeRoute(setRouteVal);
  }, []);

  return route;
}
