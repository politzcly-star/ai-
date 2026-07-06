import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import {
  createReview,
  getReviewForProject,
  updateReviewStatus,
  listReviewComments,
  addReviewComment,
  deleteReviewComment,
  toggleReviewLike,
  getReviewLikeCount,
  hasUserLikedReview,
  addCollaborator,
  getCollaborators,
  getUserRole,
  removeCollaborator,
  type ReviewStatus,
  type CollaboratorRole,
} from './db.js';
import { getAuthContext, type AuthContext } from './auth-routes.js';

export function buildReviewRouter(db: SqliteDb): ReturnType<typeof express.Router> {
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

  // Helper to check if user can modify review
  function canModifyReview(projectId: string, userId: string): boolean {
    const role = getUserRole(db, projectId, userId);
    return role === 'owner' || role === 'reviewer';
  }

  // GET /api/projects/:projectId/reviews - Get review for project
  router.get('/projects/:projectId/reviews', (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const projectId = req.params.projectId as string;

      const review = getReviewForProject(db, projectId);
      if (!review) {
        res.json({ review: null, canModify: false, hasLiked: false, likeCount: 0, comments: [] });
        return;
      }

      const canModify = canModifyReview(projectId, authContext.userId);
      const hasLiked = hasUserLikedReview(db, review.id, authContext.userId);
      const likeCount = getReviewLikeCount(db, review.id);
      const comments = listReviewComments(db, review.id);

      res.json({
        review: {
          id: review.id,
          projectId: review.projectId,
          userId: review.userId,
          status: review.status,
          createdAt: review.createdAt,
          updatedAt: review.updatedAt,
        },
        canModify,
        hasLiked,
        likeCount,
        comments: comments.map(c => ({
          id: c.id,
          reviewId: c.reviewId,
          userId: c.userId,
          content: c.content,
          createdAt: c.createdAt,
        })),
      });
    } catch (err) {
      console.error('[reviews/get]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get review' } });
    }
  });

  // POST /api/projects/:projectId/reviews - Create or get review for project
  router.post('/projects/:projectId/reviews', (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const projectId = req.params.projectId as string;

      let review = getReviewForProject(db, projectId);
      if (!review) {
        review = createReview(db, projectId, authContext.userId);
      }

      res.status(201).json({
        review: {
          id: review.id,
          projectId: review.projectId,
          userId: review.userId,
          status: review.status,
          createdAt: review.createdAt,
          updatedAt: review.updatedAt,
        },
      });
    } catch (err) {
      console.error('[reviews/create]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create review' } });
    }
  });

  // PATCH /api/reviews/:id/status - Update review status
  router.patch('/reviews/:id/status', (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const reviewId = req.params.id as string;
      const { status } = req.body as { status?: string };

      const validStatuses: ReviewStatus[] = ['pending', 'in_review', 'approved', 'rejected'];
      if (!status || !validStatuses.includes(status as ReviewStatus)) {
        res.status(400).json({
          error: { code: 'BAD_REQUEST', message: 'status must be one of: pending, in_review, approved, rejected' }
        });
        return;
      }

      const review = getReviewForProject(db, '');
      // Get the projectId from the review first
      const reviewRow = db.prepare(`SELECT project_id FROM project_reviews WHERE id = ?`).get(reviewId) as { project_id: string } | undefined;
      if (!reviewRow) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Review not found' } });
        return;
      }

      if (!canModifyReview(reviewRow.project_id, authContext.userId)) {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only owner or reviewer can change status' } });
        return;
      }

      const updated = updateReviewStatus(db, reviewId, status as ReviewStatus);
      if (!updated) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Review not found' } });
        return;
      }

      res.json({
        review: {
          id: updated.id,
          projectId: updated.projectId,
          userId: updated.userId,
          status: updated.status,
          createdAt: updated.createdAt,
          updatedAt: updated.updatedAt,
        },
      });
    } catch (err) {
      console.error('[reviews/status]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update status' } });
    }
  });

  // POST /api/reviews/:id/comments - Add comment to review
  router.post('/reviews/:id/comments', (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const reviewId = req.params.id as string;
      const { content } = req.body as { content?: string };

      if (!content || typeof content !== 'string' || !content.trim()) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'content is required' } });
        return;
      }

      const comment = addReviewComment(db, reviewId, authContext.userId, content.trim());

      res.status(201).json({
        comment: {
          id: comment.id,
          reviewId: comment.reviewId,
          userId: comment.userId,
          content: comment.content,
          createdAt: comment.createdAt,
        },
      });
    } catch (err) {
      console.error('[reviews/comments]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to add comment' } });
    }
  });

  // DELETE /api/reviews/:id/comments/:commentId - Delete comment
  router.delete('/reviews/:id/comments/:commentId', (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const commentId = req.params.commentId as string;

      const comment = db.prepare(`SELECT user_id FROM review_comments WHERE id = ?`).get(commentId) as { user_id: string } | undefined;
      if (!comment) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Comment not found' } });
        return;
      }

      // Only comment author or owner/reviewer can delete
      if (comment.user_id !== authContext.userId) {
        const reviewRow = db.prepare(`SELECT project_id FROM project_reviews WHERE id = ?`).get(req.params.id) as { project_id: string } | undefined;
        if (!reviewRow || !canModifyReview(reviewRow.project_id, authContext.userId)) {
          res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot delete this comment' } });
          return;
        }
      }

      deleteReviewComment(db, commentId);
      res.json({ success: true });
    } catch (err) {
      console.error('[reviews/comments/delete]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete comment' } });
    }
  });

  // POST /api/reviews/:id/like - Toggle like
  router.post('/reviews/:id/like', (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const reviewId = req.params.id as string;

      const result = toggleReviewLike(db, reviewId, authContext.userId);
      res.json(result);
    } catch (err) {
      console.error('[reviews/like]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to toggle like' } });
    }
  });

  // DELETE /api/reviews/:id/like - Remove like
  router.delete('/reviews/:id/like', (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const reviewId = req.params.id as string;

      const result = toggleReviewLike(db, reviewId, authContext.userId);
      res.json(result);
    } catch (err) {
      console.error('[reviews/unlike]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to remove like' } });
    }
  });

  // GET /api/projects/:projectId/collaborators - List collaborators
  router.get('/projects/:projectId/collaborators', (req: Request, res: Response) => {
    try {
      const projectId = req.params.projectId as string;
      const collaborators = getCollaborators(db, projectId);

      // Get user info for each collaborator
      const result = collaborators.map(c => ({
        id: c.id,
        projectId: c.projectId,
        userId: c.userId,
        role: c.role,
        createdAt: c.createdAt,
        user: db.prepare(`
          SELECT id, email, display_name, avatar_url
          FROM users WHERE id = ?
        `).get(c.userId),
      }));

      res.json({ collaborators: result });
    } catch (err) {
      console.error('[collaborators/list]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list collaborators' } });
    }
  });

  // POST /api/projects/:projectId/collaborators - Add collaborator
  router.post('/projects/:projectId/collaborators', (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const projectId = req.params.projectId as string;
      const { email, role } = req.body as { email?: string; role?: string };

      if (!email || typeof email !== 'string') {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'email is required' } });
        return;
      }

      const validRoles: CollaboratorRole[] = ['owner', 'reviewer', 'viewer'];
      const collaboratorRole: CollaboratorRole = (role && validRoles.includes(role as CollaboratorRole)) ? role as CollaboratorRole : 'viewer';

      // Only owner can add collaborators with owner/reviewer role
      const currentRole = getUserRole(db, projectId, authContext.userId);
      if (currentRole !== 'owner' && (role === 'owner' || role === 'reviewer')) {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only owner can assign owner or reviewer role' } });
        return;
      }

      // Find user by email
      const targetUser = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email) as { id: string } | undefined;
      if (!targetUser) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found with this email' } });
        return;
      }

      const collaborator = addCollaborator(db, projectId, targetUser.id, collaboratorRole);

      res.status(201).json({
        collaborator: {
          id: collaborator.id,
          projectId: collaborator.projectId,
          userId: collaborator.userId,
          role: collaborator.role,
          createdAt: collaborator.createdAt,
        },
      });
    } catch (err) {
      console.error('[collaborators/add]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to add collaborator' } });
    }
  });

  // DELETE /api/projects/:projectId/collaborators/:userId - Remove collaborator
  router.delete('/projects/:projectId/collaborators/:userId', (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const projectId = req.params.projectId as string;
      const targetUserId = req.params.userId as string;

      // Only owner can remove collaborators
      const currentRole = getUserRole(db, projectId, authContext.userId);
      if (currentRole !== 'owner' && authContext.userId !== targetUserId) {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only owner can remove collaborators' } });
        return;
      }

      removeCollaborator(db, projectId, targetUserId);
      res.json({ success: true });
    } catch (err) {
      console.error('[collaborators/remove]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to remove collaborator' } });
    }
  });

  return router;
}
