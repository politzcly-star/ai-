import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import {
  listArtifactBranches,
  getArtifactBranch,
  createArtifactBranch,
  updateArtifactBranch,
  deleteArtifactBranch,
  getVersionsInBranch,
  getArtifactVersion,
  _createArtifactVersionWithBranch,
} from './db.js';
import { getAuthContext, type AuthContext } from './auth-routes.js';

export function buildBranchRouter(db: SqliteDb): ReturnType<typeof express.Router> {
  const router = express.Router();

  // Middleware to require auth
  router.use((req: Request, res: Response, next) => {
    const authContext = getAuthContext(req);
    if (!authContext) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    (req as Request & { odUser: AuthContext }).odUser = authContext;
    next();
  });

  // GET /api/artifacts/:id/branches - List all branches
  router.get('/artifacts/:id/branches', (req: Request, res: Response) => {
    try {
      const artifactId = req.params.id as string;
      const branches = listArtifactBranches(db, artifactId);
      res.json({
        branches: branches.map((b) => ({
          id: b.id,
          artifactId: b.artifactId,
          parentVersionId: b.parentVersionId,
          name: b.name,
          createdBy: b.createdBy,
          createdAt: b.createdAt,
          isActive: b.isActive,
        })),
      });
    } catch (err) {
      console.error('[artifacts/branches]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list branches' } });
    }
  });

  // POST /api/artifacts/:id/branches - Create a new branch
  router.post('/artifacts/:id/branches', (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const artifactId = req.params.id as string;
      const { parentVersionId, name } = req.body as {
        parentVersionId?: string;
        name?: string;
      };

      // Validate parent version exists if provided
      if (parentVersionId) {
        const parentVersion = getArtifactVersion(db, parentVersionId);
        if (!parentVersion) {
          res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Parent version not found' } });
          return;
        }
      }

      const branch = createArtifactBranch(db, {
        artifactId,
        parentVersionId,
        name: name ?? 'New Branch',
        createdBy: authContext.userId,
      });

      res.status(201).json({
        branch: {
          id: branch.id,
          artifactId: branch.artifactId,
          parentVersionId: branch.parentVersionId,
          name: branch.name,
          createdBy: branch.createdBy,
          createdAt: branch.createdAt,
          isActive: branch.isActive,
        },
      });
    } catch (err) {
      console.error('[artifacts/branches/create]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create branch' } });
    }
  });

  // PATCH /api/artifacts/:id/branches/:branchId - Update branch (rename, set active)
  router.patch('/artifacts/:id/branches/:branchId', (req: Request, res: Response) => {
    try {
      const artifactId = req.params.id as string;
      const branchId = req.params.branchId as string;
      const { name, isActive } = req.body as {
        name?: string;
        isActive?: boolean;
      };

      const existing = getArtifactBranch(db, branchId);
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Branch not found' } });
        return;
      }

      if (existing.artifactId !== artifactId) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Branch not found for this artifact' } });
        return;
      }

      const updated = updateArtifactBranch(db, branchId, { name, isActive });
      if (!updated) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Branch not found' } });
        return;
      }

      res.json({
        branch: {
          id: updated.id,
          artifactId: updated.artifactId,
          parentVersionId: updated.parentVersionId,
          name: updated.name,
          createdBy: updated.createdBy,
          createdAt: updated.createdAt,
          isActive: updated.isActive,
        },
      });
    } catch (err) {
      console.error('[artifacts/branches/update]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update branch' } });
    }
  });

  // DELETE /api/artifacts/:id/branches/:branchId - Soft delete branch
  router.delete('/artifacts/:id/branches/:branchId', (req: Request, res: Response) => {
    try {
      const artifactId = req.params.id as string;
      const branchId = req.params.branchId as string;

      const existing = getArtifactBranch(db, branchId);
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Branch not found' } });
        return;
      }

      if (existing.artifactId !== artifactId) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Branch not found for this artifact' } });
        return;
      }

      const deleted = deleteArtifactBranch(db, branchId);
      res.json({ success: deleted });
    } catch (err) {
      console.error('[artifacts/branches/delete]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete branch' } });
    }
  });

  // GET /api/artifacts/:id/branches/:branchId/versions - Get versions in branch
  router.get('/artifacts/:id/branches/:branchId/versions', (req: Request, res: Response) => {
    try {
      const artifactId = req.params.id as string;
      const branchId = req.params.branchId as string;

      const existing = getArtifactBranch(db, branchId);
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Branch not found' } });
        return;
      }

      if (existing.artifactId !== artifactId) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Branch not found for this artifact' } });
        return;
      }

      const versions = getVersionsInBranch(db, branchId);
      res.json({
        versions: versions.map((v) => ({
          id: v.id,
          versionNumber: v.versionNumber,
          source: v.source,
          createdAt: v.createdAt,
          createdBy: v.createdBy,
          comment: v.comment,
          branchId: v.branchId,
        })),
      });
    } catch (err) {
      console.error('[artifacts/branches/versions]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get branch versions' } });
    }
  });

  // POST /api/artifacts/:id/branches/:branchId/versions - Create version in branch
  router.post('/artifacts/:id/branches/:branchId/versions', (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const artifactId = req.params.id as string;
      const branchId = req.params.branchId as string;
      const { snapshotJson, source, comment, projectId } = req.body as {
        snapshotJson?: string;
        source?: string;
        comment?: string;
        projectId?: string;
      };

      if (!snapshotJson || typeof snapshotJson !== 'string') {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'snapshotJson is required' } });
        return;
      }

      if (!source || (source !== 'comment-edit' && source !== 'manual-edit')) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'source must be "comment-edit" or "manual-edit"' } });
        return;
      }

      // Validate branch exists
      const existing = getArtifactBranch(db, branchId);
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Branch not found' } });
        return;
      }

      if (existing.artifactId !== artifactId) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Branch not found for this artifact' } });
        return;
      }

      const version = _createArtifactVersionWithBranch(db, {
        projectId: projectId ?? '',
        artifactId,
        snapshotJson,
        source: source as 'comment-edit' | 'manual-edit',
        createdBy: authContext.userId,
        comment,
        branchId,
      });

      res.status(201).json({
        id: version.id,
        versionNumber: version.versionNumber,
        branchId: version.branchId,
      });
    } catch (err) {
      console.error('[artifacts/branches/versions/create]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create version in branch' } });
    }
  });

  return router;
}
