import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import {
  createShowcaseSubmission,
  getShowcaseSubmission,
  approveShowcaseSubmission,
  rejectShowcaseSubmission,
  listApprovedSubmissions,
  listPendingSubmissions,
  listUserSubmissions,
  type CreateShowcaseSubmissionInput,
} from './db.js';
import { getAuthContext } from './auth-routes.js';
import type { AuthContext } from './auth-routes.js';

export function buildShowcaseRouter(_db: SqliteDb): ReturnType<typeof express.Router> {
  const router = express.Router();

  function hasAdminAccess(auth: AuthContext | null): auth is AuthContext {
    if (!auth) return false;
    const row = _db.prepare(`SELECT is_admin AS isAdmin FROM users WHERE id = ?`).get(auth.userId) as { isAdmin?: number | boolean } | undefined;
    return row?.isAdmin === true || row?.isAdmin === 1;
  }

  // GET /api/showcase - List approved submissions (public)
  router.get('/showcase', (req: Request, res: Response) => {
    try {
      const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
      const offset = parseInt(req.query.offset as string) || 0;
      const submissions = listApprovedSubmissions(_db, { limit, offset });
      res.json({
        submissions: submissions.map((s) => ({
          id: s.id,
          userId: s.userId,
          userName: s.userName,
          projectId: s.projectId,
          artifactId: s.artifactId,
          title: s.title,
          description: s.description,
          imageUrl: s.imageUrl,
          approvedAt: s.approvedAt,
        })),
      });
    } catch (err) {
      console.error('[showcase/list]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list showcase submissions' } });
    }
  });

  // GET /api/showcase/:id - Get single submission detail (public)
  router.get('/showcase/:id', (req: Request, res: Response) => {
    try {
      const submission = getShowcaseSubmission(_db, req.params.id);
      if (!submission) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Submission not found' } });
        return;
      }
      // Only show approved submissions publicly
      if (submission.status !== 'approved') {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Submission not found' } });
        return;
      }
      res.json({
        submission: {
          id: submission.id,
          userId: submission.userId,
          userName: submission.userName,
          projectId: submission.projectId,
          artifactId: submission.artifactId,
          title: submission.title,
          description: submission.description,
          imageUrl: submission.imageUrl,
          approvedAt: submission.approvedAt,
        },
      });
    } catch (err) {
      console.error('[showcase/detail]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get submission' } });
    }
  });

  // POST /api/showcase - Create submission (authenticated)
  router.post('/showcase', async (req: Request, res: Response) => {
    try {
      const auth = getAuthContext(req);
      if (!auth) {
        res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
        return;
      }

      const { projectId, artifactId, title, description, imageUrl } = req.body as {
        projectId?: string;
        artifactId?: string;
        title?: string;
        description?: string;
        imageUrl?: string;
      };

      if (!projectId || !title || !description) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'projectId, title, and description are required' } });
        return;
      }

      const input: CreateShowcaseSubmissionInput = {
        userId: auth.userId,
        userName: auth.email || 'Anonymous',
        projectId,
        artifactId: artifactId || null,
        title: title.trim(),
        description: description.trim(),
        imageUrl: imageUrl || null,
      };

      const submission = createShowcaseSubmission(_db, input);
      res.status(201).json({
        submission: {
          id: submission.id,
          userId: submission.userId,
          userName: submission.userName,
          projectId: submission.projectId,
          artifactId: submission.artifactId,
          title: submission.title,
          description: submission.description,
          imageUrl: submission.imageUrl,
          status: submission.status,
          submittedAt: submission.submittedAt,
        },
      });
    } catch (err) {
      console.error('[showcase/create]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create submission' } });
    }
  });

  // GET /api/showcase/my - Get current user's submissions (authenticated)
  router.get('/showcase/my', (req: Request, res: Response) => {
    try {
      const auth = getAuthContext(req);
      if (!auth) {
        res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
        return;
      }

      const submissions = listUserSubmissions(_db, auth.userId);
      res.json({
        submissions: submissions.map((s) => ({
          id: s.id,
          userId: s.userId,
          userName: s.userName,
          projectId: s.projectId,
          artifactId: s.artifactId,
          title: s.title,
          description: s.description,
          imageUrl: s.imageUrl,
          status: s.status,
          submittedAt: s.submittedAt,
          reviewedAt: s.reviewedAt,
        })),
      });
    } catch (err) {
      console.error('[showcase/my]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list submissions' } });
    }
  });

  // Admin routes
  // GET /api/admin/showcase/pending - List pending submissions (admin)
  router.get('/admin/showcase/pending', (req: Request, res: Response) => {
    try {
      const auth = getAuthContext(req);
      if (!hasAdminAccess(auth)) {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Admin access required' } });
        return;
      }

      const submissions = listPendingSubmissions(_db);
      res.json({
        submissions: submissions.map((s) => ({
          id: s.id,
          userId: s.userId,
          userName: s.userName,
          projectId: s.projectId,
          artifactId: s.artifactId,
          title: s.title,
          description: s.description,
          imageUrl: s.imageUrl,
          status: s.status,
          submittedAt: s.submittedAt,
        })),
      });
    } catch (err) {
      console.error('[showcase/admin/pending]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list pending submissions' } });
    }
  });

  // PATCH /api/admin/showcase/:id/approve - Approve submission (admin)
  router.patch('/admin/showcase/:id/approve', (req: Request, res: Response) => {
    try {
      const auth = getAuthContext(req);
      if (!hasAdminAccess(auth)) {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Admin access required' } });
        return;
      }

      const submission = approveShowcaseSubmission(_db, req.params.id, auth.userId);
      if (!submission) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Submission not found' } });
        return;
      }

      res.json({
        submission: {
          id: submission.id,
          status: submission.status,
          reviewedAt: submission.reviewedAt,
          approvedAt: submission.approvedAt,
        },
      });
    } catch (err) {
      console.error('[showcase/admin/approve]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to approve submission' } });
    }
  });

  // PATCH /api/admin/showcase/:id/reject - Reject submission (admin)
  router.patch('/admin/showcase/:id/reject', (req: Request, res: Response) => {
    try {
      const auth = getAuthContext(req);
      if (!hasAdminAccess(auth)) {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Admin access required' } });
        return;
      }

      const submission = rejectShowcaseSubmission(_db, req.params.id, auth.userId);
      if (!submission) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Submission not found' } });
        return;
      }

      res.json({
        submission: {
          id: submission.id,
          status: submission.status,
          reviewedAt: submission.reviewedAt,
        },
      });
    } catch (err) {
      console.error('[showcase/admin/reject]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to reject submission' } });
    }
  });

  return router;
}
