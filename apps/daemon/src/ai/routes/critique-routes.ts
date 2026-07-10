import type { Express } from 'express';
import { getAuthContext } from '../../auth-routes.js';
import { getProject, type SqliteDb } from '../../db.js';
import { handleCritiqueArtifact } from '../../critique/artifact-handler.js';
import { handleCritiqueInterrupt } from '../../critique/interrupt-handler.js';
import type { RunRegistry } from '../../critique/run-registry.js';

export interface RegisterCritiqueRoutesDeps {
  db: SqliteDb;
  registry: RunRegistry;
  artifactsRoot: string;
  responseCapBytes: number;
}

export function registerCritiqueRoutes(
  app: Express,
  deps: RegisterCritiqueRoutesDeps,
): void {
  const {
    db,
    registry,
    artifactsRoot,
    responseCapBytes,
  } = deps;

  // POST /api/projects/:projectId/critique/:runId/interrupt
  // Cascades an AbortController to the in-flight orchestrator for the given run.
  app.post(
    '/api/projects/:projectId/critique/:runId/interrupt',
    (req, res, next) => {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.projectId, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      next();
    },
    handleCritiqueInterrupt(db, registry),
  );

  // GET /api/projects/:projectId/critique/:runId/artifact
  // Streams the SHIP <ARTIFACT> body the orchestrator persisted, with
  // mime derived from the file extension on disk. Cross-project leak
  // guard mirrors the interrupt route. The web layer fetches this as
  // the logical artifact handle so it never sees daemon paths.
  //
  // Response cap is threaded from cfg.parserMaxBlockBytes so a row that
  // the orchestrator + writer accepted is always retrievable; without
  // this, raising OD_CRITIQUE_PARSER_MAX_BLOCK_BYTES above the
  // hard-coded ceiling would 404 a valid artifact (codex P2 on PR #1085).
  app.get(
    '/api/projects/:projectId/critique/:runId/artifact',
    (req, res, next) => {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.projectId, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      next();
    },
    handleCritiqueArtifact(db, {
      artifactsRoot,
      responseCapBytes,
    }),
  );
}
