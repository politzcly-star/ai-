import type { Express, Request } from 'express';

import type { OrbitService } from '../../orbit.js';

type LocalSameOriginGuard = (req: Request, resolvedPort: number) => boolean;

export interface RegisterOrbitRoutesDeps {
  orbitService: OrbitService;
  getResolvedPort: () => number;
  isLocalSameOrigin: LocalSameOriginGuard;
}

function routeErrorMessage(err: unknown): string {
  return String(err && (err as Error).message ? (err as Error).message : err);
}

export function registerOrbitRoutes(
  app: Express,
  deps: RegisterOrbitRoutesDeps,
): void {
  const { orbitService, getResolvedPort, isLocalSameOrigin } = deps;

  app.get('/api/orbit/status', async (req, res) => {
    if (!isLocalSameOrigin(req, getResolvedPort())) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    try {
      res.json(await orbitService.status());
    } catch (err) {
      res.status(500).json({ error: routeErrorMessage(err) });
    }
  });

  app.post('/api/orbit/run', async (req, res) => {
    if (!isLocalSameOrigin(req, getResolvedPort())) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    try {
      res.json(await orbitService.start('manual'));
    } catch (err) {
      res.status(500).json({ error: routeErrorMessage(err) });
    }
  });
}
