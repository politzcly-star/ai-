import type { Express, Request } from 'express';

import {
  readAppConfig as defaultReadAppConfig,
  writeAppConfig as defaultWriteAppConfig,
  type AppConfigPrefs,
  type OrbitConfigPrefs,
} from './app-config.js';
import { isLocalSameOrigin as defaultIsLocalSameOrigin } from './origin-validation.js';

type AppConfigReader = (dataDir: string) => Promise<AppConfigPrefs>;
type AppConfigWriter = (
  dataDir: string,
  body: Record<string, unknown>,
) => Promise<AppConfigPrefs>;
type SameOriginGate = (
  req: Request,
  resolvedPort: number | string | null | undefined,
) => boolean;
type ResolvedPortInput =
  | number
  | string
  | null
  | undefined
  | (() => number | string | null | undefined);

export interface AppConfigOrbitService {
  configure(config: Partial<OrbitConfigPrefs> | undefined): void;
}

export interface RegisterAppConfigRoutesDeps {
  dataDir: string;
  resolvedPort: ResolvedPortInput;
  orbitService?: AppConfigOrbitService;
  configureOrbit?: (config: Partial<OrbitConfigPrefs> | undefined) => void;
  readAppConfig?: AppConfigReader;
  writeAppConfig?: AppConfigWriter;
  isLocalSameOrigin?: SameOriginGate;
}

export function registerAppConfigRoutes(
  app: Express,
  deps: RegisterAppConfigRoutesDeps,
): void {
  const readConfig = deps.readAppConfig ?? defaultReadAppConfig;
  const writeConfig = deps.writeAppConfig ?? defaultWriteAppConfig;
  const sameOrigin = deps.isLocalSameOrigin ?? defaultIsLocalSameOrigin;
  const configureOrbit =
    deps.configureOrbit ?? ((config) => deps.orbitService?.configure(config));

  app.get('/api/app-config', async (req, res) => {
    if (!sameOrigin(req, currentResolvedPort(deps.resolvedPort))) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    try {
      const config = await readConfig(deps.dataDir);
      res.json({ config });
    } catch (err) {
      res.status(500).json({ error: legacyErrorMessage(err) });
    }
  });

  app.put('/api/app-config', async (req, res) => {
    if (!sameOrigin(req, currentResolvedPort(deps.resolvedPort))) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    try {
      const config = await writeConfig(deps.dataDir, req.body);
      configureOrbit(config.orbit);
      res.json({ config });
    } catch (err) {
      res.status(500).json({ error: legacyErrorMessage(err) });
    }
  });
}

function currentResolvedPort(input: ResolvedPortInput): number | string | null | undefined {
  return typeof input === 'function' ? input() : input;
}

function legacyErrorMessage(err: unknown): string {
  const maybeError = err as { message?: unknown } | null | undefined;
  return String(maybeError && maybeError.message ? maybeError.message : err);
}
