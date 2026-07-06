// @ts-nocheck
import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import {
  listAllTagsForUser,
  listTagsForProject,
  addTagToProject,
  removeTagFromProject,
  createFolder,
  listFolders,
  updateFolder,
  deleteFolder,
  assignProjectToFolder,
  unassignProjectFromFolder,
  listProjectsInFolder,
  getProjectFolders,
  searchProjects,
  getUnfiledProjects,
  getProject,
  listProjects,
} from './db.js';
import { getAuthContext, requireAuth } from './auth-routes.js';

export function buildProjectMetaRouter(db: SqliteDb): ReturnType<typeof express.Router> {
  const router = express.Router();

  // Helper to get user ID
  function getUserId(req: Request): string | null {
    const ctx = getAuthContext(req);
    return ctx?.userId ?? null;
  }

  // GET /api/projects/tags - list all tags for current user
  router.get('/tags', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    try {
      const tags = listAllTagsForUser(db, userId);
      res.json({ tags });
    } catch (err) {
      console.error('[project-meta/tags]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list tags' } });
    }
  });

  // POST /api/projects/:id/tags - add tag to project
  router.post('/:id/tags', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const { id } = req.params;
    const { tag } = req.body as { tag?: string };
    if (!tag || typeof tag !== 'string' || !tag.trim()) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Tag is required' } });
      return;
    }
    const trimmedTag = tag.trim().toLowerCase();
    try {
      const project = getProject(db, id, userId);
      if (!project) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
        return;
      }
      const result = addTagToProject(db, id, trimmedTag, userId);
      res.status(201).json({ tag: result });
    } catch (err) {
      console.error('[project-meta/add-tag]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to add tag' } });
    }
  });

  // DELETE /api/projects/:id/tags/:tag - remove tag from project
  router.delete('/:id/tags/:tag', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const { id, tag } = req.params;
    try {
      const project = getProject(db, id, userId);
      if (!project) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
        return;
      }
      const success = removeTagFromProject(db, id, decodeURIComponent(tag));
      res.json({ success });
    } catch (err) {
      console.error('[project-meta/remove-tag]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to remove tag' } });
    }
  });

  // GET /api/projects/folders - list folders for current user
  router.get('/folders', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    try {
      const folders = listFolders(db, userId);
      res.json({ folders });
    } catch (err) {
      console.error('[project-meta/folders]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list folders' } });
    }
  });

  // POST /api/projects/folders - create folder
  router.post('/folders', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const { name, parentId } = req.body as { name?: string; parentId?: string };
    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Folder name is required' } });
      return;
    }
    try {
      const folder = createFolder(db, name.trim(), userId, parentId ?? null);
      res.status(201).json({ folder });
    } catch (err) {
      console.error('[project-meta/create-folder]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create folder' } });
    }
  });

  // PATCH /api/projects/folders/:id - update folder
  router.patch('/folders/:id', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const { id } = req.params;
    const { name } = req.body as { name?: string };
    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Folder name is required' } });
      return;
    }
    try {
      const folder = updateFolder(db, id, userId, name.trim());
      if (!folder) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Folder not found' } });
        return;
      }
      res.json({ folder });
    } catch (err) {
      console.error('[project-meta/update-folder]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update folder' } });
    }
  });

  // DELETE /api/projects/folders/:id - delete folder
  router.delete('/folders/:id', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const { id } = req.params;
    try {
      const success = deleteFolder(db, id, userId);
      res.json({ success });
    } catch (err) {
      console.error('[project-meta/delete-folder]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete folder' } });
    }
  });

  // POST /api/projects/:id/folders/:folderId - assign project to folder
  router.post('/:id/folders/:folderId', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const { id, folderId } = req.params;
    try {
      const project = getProject(db, id, userId);
      if (!project) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
        return;
      }
      assignProjectToFolder(db, id, folderId, userId);
      res.json({ success: true });
    } catch (err) {
      console.error('[project-meta/assign-folder]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to assign project to folder' } });
    }
  });

  // DELETE /api/projects/:id/folders/:folderId - unassign project from folder
  router.delete('/:id/folders/:folderId', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const { id, folderId } = req.params;
    try {
      const project = getProject(db, id, userId);
      if (!project) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
        return;
      }
      const success = unassignProjectFromFolder(db, id, folderId, userId);
      res.json({ success });
    } catch (err) {
      console.error('[project-meta/unassign-folder]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to unassign project from folder' } });
    }
  });

  // GET /api/projects/search?q= - search projects by name/tags
  router.get('/search', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const { q } = req.query as { q?: string };
    if (!q || typeof q !== 'string' || !q.trim()) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Search query is required' } });
      return;
    }
    try {
      const projectIds = searchProjects(db, q.trim(), userId);
      const allProjects = listProjects(db, userId);
      const matchedProjects = allProjects.filter(p => projectIds.includes(p.id));
      res.json({ projects: matchedProjects });
    } catch (err) {
      console.error('[project-meta/search]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to search projects' } });
    }
  });

  // GET /api/projects/folders/:id/projects - list projects in a folder
  router.get('/folders/:id/projects', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const { id } = req.params;
    try {
      const projectIds = listProjectsInFolder(db, id, userId);
      const allProjects = listProjects(db, userId);
      const folderProjects = allProjects.filter(p => projectIds.includes(p.id));
      res.json({ projects: folderProjects });
    } catch (err) {
      console.error('[project-meta/folder-projects]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list folder projects' } });
    }
  });

  // GET /api/projects/unfiled - list unfiled projects
  router.get('/unfiled', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    try {
      const projectIds = getUnfiledProjects(db, userId);
      const allProjects = listProjects(db, userId);
      const unfiledProjects = allProjects.filter(p => projectIds.includes(p.id));
      res.json({ projects: unfiledProjects });
    } catch (err) {
      console.error('[project-meta/unfiled]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list unfiled projects' } });
    }
  });

  // GET /api/projects/:id/folders - get folders for a project
  router.get('/:id/folders', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const { id } = req.params;
    try {
      const project = getProject(db, id, userId);
      if (!project) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
        return;
      }
      const folders = getProjectFolders(db, id);
      res.json({ folders });
    } catch (err) {
      console.error('[project-meta/project-folders]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get project folders' } });
    }
  });

  return router;
}
