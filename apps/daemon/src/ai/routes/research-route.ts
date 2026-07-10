import type { Express, Request } from 'express';
import { searchResearch, ResearchError } from '../../research/index.js';

type LocalSameOriginGuard = (req: Request, resolvedPort: number) => boolean;

export interface RegisterResearchRouteDeps {
  projectRoot: string;
  getResolvedPort: () => number;
  isLocalSameOrigin: LocalSameOriginGuard;
}

export function registerResearchRoute(
  app: Express,
  deps: RegisterResearchRouteDeps,
): void {
  const {
    projectRoot: PROJECT_ROOT,
    getResolvedPort,
    isLocalSameOrigin,
  } = deps;

  app.post('/api/research/search', async (req, res) => {
    if (!isLocalSameOrigin(req, getResolvedPort())) {
      return res.status(403).json({
        error:
          'cross-origin request rejected: research search is restricted to the local UI / CLI',
      });
    }

    try {
      const result = await searchResearch({
        projectRoot: PROJECT_ROOT,
        query: req.body?.query,
        maxSources:
          typeof req.body?.maxSources === 'number'
            ? req.body.maxSources
            : undefined,
        providers: Array.isArray(req.body?.providers)
          ? req.body.providers
          : undefined,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof ResearchError) {
        return res.status(err.status).json({
          error: { code: err.code, message: err.message },
        });
      }
      res.status(500).json({
        error: {
          code: 'RESEARCH_FAILED',
          message: String(err && err.message ? err.message : err),
        },
      });
    }
  });
}
