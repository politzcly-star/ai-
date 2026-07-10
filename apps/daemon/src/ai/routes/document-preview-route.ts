import type { Express, Response } from 'express';

import { getAuthContext } from '../../auth-routes.js';
import { getProject, type SqliteDb } from '../../db.js';
import { readProjectFile } from '../../projects.js';
import { createDocumentPreviewWorkflowRunner } from '../workflows/document-workflow.js';

type SendApiError = (
  res: Response,
  status: number,
  code: string,
  message: string,
  init?: Record<string, unknown>,
) => Response;

export interface RegisterDocumentPreviewRouteDeps {
  db: SqliteDb;
  projectsRoot: string;
  sendApiError: SendApiError;
}

export function registerDocumentPreviewRoute(
  app: Express,
  deps: RegisterDocumentPreviewRouteDeps,
): void {
  const { db, projectsRoot: PROJECTS_DIR, sendApiError } = deps;
  const documentPreviewWorkflow = createDocumentPreviewWorkflowRunner();

  app.get('/api/projects/:id/files/:name/preview', async (req, res) => {
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.id, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      const project = getProject(db, req.params.id, user.userId);
      const file = await readProjectFile(
        PROJECTS_DIR,
        req.params.id,
        req.params.name,
        project?.metadata,
      );
      const preview = await documentPreviewWorkflow.run({ file });
      res.json(preview);
    } catch (err) {
      const maybeError = err as { code?: string; message?: string; statusCode?: number } | null | undefined;
      const status =
        maybeError && maybeError.statusCode
          ? maybeError.statusCode
          : maybeError && maybeError.code === 'ENOENT'
            ? 404
            : 400;
      sendApiError(
        res,
        status,
        status === 404 ? 'FILE_NOT_FOUND' : 'BAD_REQUEST',
        maybeError?.message || 'preview unavailable',
      );
    }
  });
}
