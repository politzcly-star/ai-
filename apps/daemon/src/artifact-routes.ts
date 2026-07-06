import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import os from 'node:os';
import type { SqliteDb } from './db.js';
import {
  listArtifactVersions,
  getArtifactVersion,
  createArtifactVersion,
  getArtifactSnapshotByVersionId,
  listArtifactComments,
  getArtifactComment,
  createArtifactComment,
  resolveArtifactComment,
  deleteArtifactComment,
  getArtifactRating,
  upsertArtifactRating,
} from './db.js';
import { getAuthContext, type AuthContext } from './auth-routes.js';
import { listFiles, type ProjectFileMetadata } from './projects.js';
import { computeQualityScore, type QualityScore } from './quality-score.js';

// PROJECTS_DIR matches the definition in server.ts
const RUNTIME_DATA_DIR = path.join(os.homedir(), '.od');
const PROJECTS_DIR = path.join(RUNTIME_DATA_DIR, 'projects');

export function buildArtifactRouter(db: SqliteDb): ReturnType<typeof express.Router> {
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

  // ---------- artifact versions ----------

  // GET /api/artifacts/:id/versions - List all versions
  router.get('/artifacts/:id/versions', (req: Request, res: Response) => {
    try {
      const artifactId = req.params.id as string;
      const versions = listArtifactVersions(db, artifactId);
      res.json({
        versions: versions.map((v) => ({
          id: v.id,
          versionNumber: v.versionNumber,
          source: v.source,
          createdAt: v.createdAt,
          createdBy: v.createdBy,
          comment: v.comment,
        })),
      });
    } catch (err) {
      console.error('[artifacts/versions]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list versions' } });
    }
  });

  // GET /api/artifacts/:id/versions/:versionId - Get specific version
  router.get('/artifacts/:id/versions/:versionId', (req: Request, res: Response) => {
    try {
      const versionId = req.params.versionId as string;
      const version = getArtifactVersion(db, versionId);
      if (!version) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Version not found' } });
        return;
      }
      // Parse the snapshot JSON
      let snapshot = null;
      try {
        snapshot = JSON.parse(version.snapshotJson);
      } catch {
        snapshot = version.snapshotJson;
      }
      res.json({
        version: {
          id: version.id,
          versionNumber: version.versionNumber,
          source: version.source,
          createdAt: version.createdAt,
          createdBy: version.createdBy,
          comment: version.comment,
          snapshot,
        },
      });
    } catch (err) {
      console.error('[artifacts/version]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get version' } });
    }
  });

  // POST /api/artifacts/:id/versions - Save artifact version
  router.post('/artifacts/:id/versions', (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const artifactId = req.params.id as string;
      const { snapshotJson, source, comment, projectId, branchId } = req.body as {
        snapshotJson?: string;
        source?: string;
        comment?: string;
        projectId?: string;
        branchId?: string;
      };

      if (!snapshotJson || typeof snapshotJson !== 'string') {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'snapshotJson is required' } });
        return;
      }

      if (!source || (source !== 'comment-edit' && source !== 'manual-edit')) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'source must be "comment-edit" or "manual-edit"' } });
        return;
      }

      const version = createArtifactVersion(db, {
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
      console.error('[artifacts/versions/create]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create version' } });
    }
  });

  // POST /api/artifacts/:id/rollback - Rollback to version
  router.post('/artifacts/:id/rollback', (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const artifactId = req.params.id as string;
      const { versionId } = req.body as { versionId?: string };

      if (!versionId || typeof versionId !== 'string') {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'versionId is required' } });
        return;
      }

      // Get the target version
      const targetVersion = getArtifactVersion(db, versionId);
      if (!targetVersion) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Version not found' } });
        return;
      }

      // Create a new version from the rollback target (this becomes the new current version)
      const newVersion = createArtifactVersion(db, {
        projectId: targetVersion.projectId,
        artifactId,
        snapshotJson: targetVersion.snapshotJson,
        source: 'manual-edit',
        createdBy: authContext.userId,
        comment: `Rolled back from version ${targetVersion.versionNumber}`,
      });

      res.json({
        success: true,
        newVersionId: newVersion.id,
        newVersionNumber: newVersion.versionNumber,
      });
    } catch (err) {
      console.error('[artifacts/rollback]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to rollback' } });
    }
  });

  // POST /api/artifacts/:id/insert-image - Insert an image into an artifact
  router.post('/artifacts/:id/insert-image', async (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const artifactId = req.params.id as string;
      const { imageUrl, imageName, positionX, positionY, projectId } = req.body as {
        imageUrl?: string;
        imageName?: string;
        positionX?: number;
        positionY?: number;
        projectId?: string;
      };

      if (!imageUrl || typeof imageUrl !== 'string') {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'imageUrl is required' } });
        return;
      }

      if (!projectId || typeof projectId !== 'string') {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'projectId is required' } });
        return;
      }

      // Get the latest artifact version
      const versions = listArtifactVersions(db, artifactId);
      if (versions.length === 0) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'No artifact versions found' } });
        return;
      }

      const latestVersion = versions[0]!;
      const currentSnapshot = latestVersion.snapshotJson;

      // Parse snapshot to get the HTML content
      let htmlContent = currentSnapshot;
      try {
        const parsed = JSON.parse(currentSnapshot);
        if (typeof parsed === 'string') {
          htmlContent = parsed;
        } else if (parsed?.html) {
          htmlContent = parsed.html;
        } else if (parsed?.source) {
          htmlContent = parsed.source;
        }
      } catch {
        // Not JSON, use as-is
      }

      // For HTML artifacts, insert the image
      if (typeof htmlContent === 'string' && htmlContent.includes('<html') || htmlContent.includes('<!DOCTYPE')) {
        const imageTag = buildImageInsertTag(imageUrl, imageName, positionX, positionY);
        const newHtmlContent = insertImageIntoHtml(htmlContent, imageTag, positionX, positionY);

        // Create new version with updated content
        const newSnapshot = JSON.stringify({ html: newHtmlContent, source: newHtmlContent });
        const newVersion = createArtifactVersion(db, {
          projectId,
          artifactId,
          snapshotJson: newSnapshot,
          source: 'manual-edit',
          createdBy: authContext.userId,
          comment: `Inserted image: ${imageName || imageUrl}`,
        });

        res.status(201).json({
          success: true,
          versionId: newVersion.id,
          versionNumber: newVersion.versionNumber,
        });
      } else {
        res.status(400).json({
          error: {
            code: 'UNSUPPORTED_TYPE',
            message: 'This artifact type does not support image insertion',
          },
        });
      }
    } catch (err) {
      console.error('[artifacts/insert-image]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to insert image' } });
    }
  });

  // GET /api/projects/:id/media - List all media (images) in a project
  router.get('/projects/:id/media', async (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const projectId = req.params.id as string;

      // Get project to access metadata
      const { getProject } = await import('./db.js');
      const project = getProject(db, projectId, authContext.userId);
      if (!project) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
        return;
      }

      const metadata = project.metadata as ProjectFileMetadata | undefined;
      const files = await listFiles(PROJECTS_DIR, projectId, { metadata });
      const images = files
        .filter((f) => f.kind === 'image')
        .map((f) => ({
          id: f.name,
          name: f.name,
          url: `/api/projects/${projectId}/files/${encodeURIComponent(f.name)}`,
          size: f.size,
          width: undefined as number | undefined,
          height: undefined as number | undefined,
          createdAt: f.mtime,
          thumbnailUrl: `/api/projects/${projectId}/files/${encodeURIComponent(f.name)}`,
        }));

      res.json({ images });
    } catch (err) {
      console.error('[projects/media]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list media' } });
    }
  });

  // ---------- artifact comments ----------

  // GET /api/artifacts/:id/comments - List comments
  router.get('/artifacts/:id/comments', (req: Request, res: Response) => {
    try {
      const artifactId = req.params.id as string;
      const comments = listArtifactComments(db, artifactId);
      res.json({ comments });
    } catch (err) {
      console.error('[artifacts/comments]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list comments' } });
    }
  });

  // POST /api/artifacts/:id/comments - Add comment
  router.post('/artifacts/:id/comments', (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const artifactId = req.params.id as string;
      const { content, positionX, positionY } = req.body as {
        content?: string;
        positionX?: number;
        positionY?: number;
      };

      if (!content || typeof content !== 'string' || !content.trim()) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'content is required' } });
        return;
      }

      const comment = createArtifactComment(db, {
        artifactId,
        userId: authContext.userId,
        content: content.trim(),
        positionX,
        positionY,
      });

      res.status(201).json({ comment });
    } catch (err) {
      console.error('[artifacts/comments/create]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create comment' } });
    }
  });

  // PATCH /api/comments/:id/resolve - Mark resolved
  router.patch('/comments/:id/resolve', (req: Request, res: Response) => {
    try {
      const commentId = req.params.id as string;
      const { resolved } = req.body as { resolved?: boolean };

      if (typeof resolved !== 'boolean') {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'resolved boolean is required' } });
        return;
      }

      const comment = resolveArtifactComment(db, commentId, resolved);
      if (!comment) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Comment not found' } });
        return;
      }

      res.json({ comment });
    } catch (err) {
      console.error('[artifacts/comments/resolve]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to resolve comment' } });
    }
  });

  // DELETE /api/comments/:id - Delete comment
  router.delete('/comments/:id', (req: Request, res: Response) => {
    try {
      const commentId = req.params.id as string;
      const deleted = deleteArtifactComment(db, commentId);
      if (!deleted) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Comment not found' } });
        return;
      }
      res.json({ success: true });
    } catch (err) {
      console.error('[artifacts/comments/delete]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete comment' } });
    }
  });

  // ---------- artifact ratings ----------

  // GET /api/artifacts/:id/rating - Get current user's rating
  router.get('/artifacts/:id/rating', (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const artifactId = req.params.id as string;
      const rating = getArtifactRating(db, artifactId, authContext.userId);
      if (!rating) {
        res.json({ rating: null });
        return;
      }
      res.json({
        rating: {
          rating: rating.rating,
          feedback: rating.feedback,
          createdAt: rating.createdAt,
        },
      });
    } catch (err) {
      console.error('[artifacts/rating]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get rating' } });
    }
  });

  // POST /api/artifacts/:id/rating - Submit/update rating
  router.post('/artifacts/:id/rating', (req: Request, res: Response) => {
    try {
      const authContext = (req as Request & { odUser: AuthContext }).odUser;
      const artifactId = req.params.id as string;
      const { rating, feedback } = req.body as { rating?: number; feedback?: string };

      if (!rating || typeof rating !== 'number' || rating < 1 || rating > 5) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'rating must be a number between 1 and 5' } });
        return;
      }

      if (feedback !== undefined && typeof feedback !== 'string') {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'feedback must be a string' } });
        return;
      }

      const result = upsertArtifactRating(db, {
        artifactId,
        userId: authContext.userId,
        rating,
        feedback: feedback?.trim() || undefined,
      });

      res.status(200).json({
        rating: {
          rating: result.rating,
          feedback: result.feedback,
          createdAt: result.createdAt,
        },
      });
    } catch (err) {
      console.error('[artifacts/rating/create]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to submit rating' } });
    }
  });

  // ---------- quality score ----------

  // In-memory cache for quality scores (24 hour TTL)
  const qualityScoreCache = new Map<string, { score: QualityScore; expiresAt: number }>();

  function getCachedQualityScore(artifactId: string): QualityScore | null {
    const cached = qualityScoreCache.get(artifactId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.score;
    }
    return null;
  }

  function setCachedQualityScore(artifactId: string, score: QualityScore): void {
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
    qualityScoreCache.set(artifactId, { score, expiresAt });
  }

  function extractHtmlFromArtifact(artifactId: string): string | null {
    try {
      const versions = listArtifactVersions(db, artifactId);
      if (versions.length === 0) return null;

      const latestVersion = versions[0]!;
      const snapshot = latestVersion.snapshotJson;

      // Try to parse as JSON and extract HTML
      try {
        const parsed = JSON.parse(snapshot);
        if (typeof parsed === 'string') return parsed;
        if (parsed?.html) return parsed.html;
        if (parsed?.source) return parsed.source;
        if (parsed?.content) return parsed.content;
      } catch {
        // Not JSON, return as-is
      }

      // If it looks like HTML, return it
      if (snapshot.includes('<html') || snapshot.includes('<!DOCTYPE') || snapshot.includes('<body')) {
        return snapshot;
      }

      return null;
    } catch {
      return null;
    }
  }

  // GET /api/artifacts/:id/quality-score - Get quality score
  router.get('/artifacts/:id/quality-score', (req: Request, res: Response) => {
    try {
      const artifactId = req.params.id as string;

      // Check cache first
      const cached = getCachedQualityScore(artifactId);
      if (cached) {
        res.json({ score: cached, cached: true });
        return;
      }

      // Extract HTML from artifact
      const html = extractHtmlFromArtifact(artifactId);
      if (!html) {
        res.status(404).json({
          error: { code: 'NOT_FOUND', message: 'No HTML content found for this artifact' }
        });
        return;
      }

      // Compute quality score
      const score = computeQualityScore(html);

      // Cache the result
      setCachedQualityScore(artifactId, score);

      res.json({ score, cached: false });
    } catch (err) {
      console.error('[artifacts/quality-score]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to compute quality score' } });
    }
  });

  // POST /api/artifacts/:id/quality-score/refresh - Force recalculate quality score
  router.post('/artifacts/:id/quality-score/refresh', (req: Request, res: Response) => {
    try {
      const artifactId = req.params.id as string;

      // Clear cache
      qualityScoreCache.delete(artifactId);

      // Extract HTML from artifact
      const html = extractHtmlFromArtifact(artifactId);
      if (!html) {
        res.status(404).json({
          error: { code: 'NOT_FOUND', message: 'No HTML content found for this artifact' }
        });
        return;
      }

      // Compute quality score
      const score = computeQualityScore(html);

      // Cache the new result
      setCachedQualityScore(artifactId, score);

      res.json({ score, refreshed: true });
    } catch (err) {
      console.error('[artifacts/quality-score/refresh]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to refresh quality score' } });
    }
  });

  return router;
}

// ---------- helper functions ----------

function buildImageInsertTag(imageUrl: string, imageName?: string, _positionX?: number, _positionY?: number): string {
  const name = imageName ? ` alt="${escapeHtml(imageName)}"` : '';
  const title = imageName ? ` title="${escapeHtml(imageName)}"` : '';
  return `<img src="${escapeHtml(imageUrl)}"${name}${title} style="max-width: 100%; height: auto; display: block; margin: 16px 0;" />`;
}

function insertImageIntoHtml(html: string, imageTag: string, positionX?: number, positionY?: number): string {
  // If position is specified, insert at that position
  if (typeof positionX === 'number' && typeof positionY === 'number') {
    // For now, append to body as positioning in raw HTML is complex
    // A more sophisticated implementation could use absolute positioning
  }

  // Try to insert before </body> for best placement
  const bodyCloseIndex = html.toLowerCase().lastIndexOf('</body>');
  if (bodyCloseIndex !== -1) {
    return html.slice(0, bodyCloseIndex) + imageTag + '\n' + html.slice(bodyCloseIndex);
  }

  // Try to insert before </html>
  const htmlCloseIndex = html.toLowerCase().lastIndexOf('</html>');
  if (htmlCloseIndex !== -1) {
    return html.slice(0, htmlCloseIndex) + imageTag + '\n' + html.slice(htmlCloseIndex);
  }

  // Fallback: append to end
  return html + '\n' + imageTag;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
