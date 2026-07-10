import type { Express, Request } from 'express';

import type { AuthContext } from '../../auth-routes.js';
import type { SqliteDb } from '../../db.js';
import type { ProjectConversationRunCompletionReporter } from '../telemetry/chat-run-completion-reporting.js';

type DbRecord = Record<string, any>;

type ProjectRecord = DbRecord | null | undefined;
type ConversationRecord = DbRecord & { id: string; projectId: string };

export interface RegisterProjectConversationRoutesDeps {
  db: SqliteDb;
  getAuthContext: (req: Request) => AuthContext | null;
  getProject: (db: SqliteDb, projectId: string, userId?: string) => ProjectRecord;
  listConversations: (db: SqliteDb, projectId: string) => DbRecord[];
  insertConversation: (db: SqliteDb, conversation: DbRecord) => DbRecord | null;
  getConversation: (db: SqliteDb, conversationId: string) => ConversationRecord | null;
  updateConversation: (db: SqliteDb, conversationId: string, patch: DbRecord) => DbRecord | null;
  deleteConversation: (db: SqliteDb, conversationId: string) => void;
  listMessages: (db: SqliteDb, conversationId: string) => DbRecord[];
  upsertMessage: (db: SqliteDb, conversationId: string, message: DbRecord) => DbRecord | null;
  listPreviewComments: (db: SqliteDb, projectId: string, conversationId: string) => DbRecord[];
  upsertPreviewComment: (
    db: SqliteDb,
    projectId: string,
    conversationId: string,
    input: DbRecord,
  ) => DbRecord | null;
  updatePreviewCommentStatus: (
    db: SqliteDb,
    projectId: string,
    conversationId: string,
    commentId: string,
    status: string,
  ) => DbRecord | null;
  deletePreviewComment: (
    db: SqliteDb,
    projectId: string,
    conversationId: string,
    commentId: string,
  ) => boolean;
  updateProject: (db: SqliteDb, projectId: string, userId: string, patch: DbRecord) => ProjectRecord;
  reportProjectMessageRunCompletion: ProjectConversationRunCompletionReporter;
  randomId: () => string;
}

export function registerProjectConversationRoutes(
  app: Express,
  deps: RegisterProjectConversationRoutesDeps,
): void {
  const {
    db,
    getAuthContext,
    getProject,
    listConversations,
    insertConversation,
    getConversation,
    updateConversation,
    deleteConversation,
    listMessages,
    upsertMessage,
    listPreviewComments,
    upsertPreviewComment,
    updatePreviewCommentStatus,
    deletePreviewComment,
    updateProject,
    reportProjectMessageRunCompletion,
    randomId,
  } = deps;

  // ---- Conversations --------------------------------------------------------

  app.get('/api/projects/:id/conversations', (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    if (!getProject(db, req.params.id, user.userId)) {
      return res.status(404).json({ error: 'project not found' });
    }
    res.json({ conversations: listConversations(db, req.params.id) });
  });

  app.post('/api/projects/:id/conversations', (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    if (!getProject(db, req.params.id, user.userId)) {
      return res.status(404).json({ error: 'project not found' });
    }
    const { title } = req.body || {};
    const now = Date.now();
    const conv = insertConversation(db, {
      id: randomId(),
      projectId: req.params.id,
      title: typeof title === 'string' ? title.trim() || null : null,
      createdAt: now,
      updatedAt: now,
    });
    res.json({ conversation: conv });
  });

  app.patch('/api/projects/:id/conversations/:cid', (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    if (!getProject(db, req.params.id, user.userId)) {
      return res.status(404).json({ error: 'project not found' });
    }
    const conv = getConversation(db, req.params.cid);
    if (!conv || conv.projectId !== req.params.id) {
      return res.status(404).json({ error: 'not found' });
    }
    const updated = updateConversation(db, req.params.cid, req.body || {});
    res.json({ conversation: updated });
  });

  app.delete('/api/projects/:id/conversations/:cid', (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    if (!getProject(db, req.params.id, user.userId)) {
      return res.status(404).json({ error: 'project not found' });
    }
    const conv = getConversation(db, req.params.cid);
    if (!conv || conv.projectId !== req.params.id) {
      return res.status(404).json({ error: 'not found' });
    }
    deleteConversation(db, req.params.cid);
    res.json({ ok: true });
  });

  // ---- Messages -------------------------------------------------------------

  app.get('/api/projects/:id/conversations/:cid/messages', (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    if (!getProject(db, req.params.id, user.userId)) {
      return res.status(404).json({ error: 'project not found' });
    }
    const conv = getConversation(db, req.params.cid);
    if (!conv || conv.projectId !== req.params.id) {
      return res.status(404).json({ error: 'conversation not found' });
    }
    res.json({ messages: listMessages(db, req.params.cid) });
  });

  app.put('/api/projects/:id/conversations/:cid/messages/:mid', (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    if (!getProject(db, req.params.id, user.userId)) {
      return res.status(404).json({ error: 'project not found' });
    }
    const conv = getConversation(db, req.params.cid);
    if (!conv || conv.projectId !== req.params.id) {
      return res.status(404).json({ error: 'conversation not found' });
    }
    const m = req.body || {};
    if (m.id && m.id !== req.params.mid) {
      return res.status(400).json({ error: 'id mismatch' });
    }
    const saved = upsertMessage(db, req.params.cid, {
      ...m,
      id: req.params.mid,
    });
    // Bump the parent project's updatedAt so the project list re-orders.
    updateProject(db, req.params.id, user.userId, {});
    // Forward to Langfuse only on the explicit final message write. The web
    // stream can persist a terminal runStatus before onDone has flushed the
    // final assistant content and produced-file manifest; telemetryFinalized
    // marks the later PUT that is safe for the bridge's SQLite read.
    reportProjectMessageRunCompletion({
      savedMessage: saved,
      requestBody: m,
    });
    res.json({ message: saved });
  });

  // ---- Preview comments ----------------------------------------------------

  app.get('/api/projects/:id/conversations/:cid/comments', (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    if (!getProject(db, req.params.id, user.userId)) {
      return res.status(404).json({ error: 'project not found' });
    }
    const conv = getConversation(db, req.params.cid);
    if (!conv || conv.projectId !== req.params.id) {
      return res.status(404).json({ error: 'conversation not found' });
    }
    res.json({
      comments: listPreviewComments(db, req.params.id, req.params.cid),
    });
  });

  app.post('/api/projects/:id/conversations/:cid/comments', (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    if (!getProject(db, req.params.id, user.userId)) {
      return res.status(404).json({ error: 'project not found' });
    }
    const conv = getConversation(db, req.params.cid);
    if (!conv || conv.projectId !== req.params.id) {
      return res.status(404).json({ error: 'conversation not found' });
    }
    try {
      const comment = upsertPreviewComment(
        db,
        req.params.id,
        req.params.cid,
        req.body || {},
      );
      updateProject(db, req.params.id, user.userId, {});
      res.json({ comment });
    } catch (err) {
      res.status(400).json({ error: String(err?.message || err) });
    }
  });

  app.patch(
    '/api/projects/:id/conversations/:cid/comments/:commentId',
    (req, res) => {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.id, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      const conv = getConversation(db, req.params.cid);
      if (!conv || conv.projectId !== req.params.id) {
        return res.status(404).json({ error: 'conversation not found' });
      }
      try {
        const comment = updatePreviewCommentStatus(
          db,
          req.params.id,
          req.params.cid,
          req.params.commentId,
          req.body?.status,
        );
        if (!comment)
          return res.status(404).json({ error: 'comment not found' });
        updateProject(db, req.params.id, user.userId, {});
        res.json({ comment });
      } catch (err) {
        res.status(400).json({ error: String(err?.message || err) });
      }
    },
  );

  app.delete(
    '/api/projects/:id/conversations/:cid/comments/:commentId',
    (req, res) => {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      if (!getProject(db, req.params.id, user.userId)) {
        return res.status(404).json({ error: 'project not found' });
      }
      const conv = getConversation(db, req.params.cid);
      if (!conv || conv.projectId !== req.params.id) {
        return res.status(404).json({ error: 'conversation not found' });
      }
      const ok = deletePreviewComment(
        db,
        req.params.id,
        req.params.cid,
        req.params.commentId,
      );
      if (!ok) return res.status(404).json({ error: 'comment not found' });
      updateProject(db, req.params.id, user.userId, {});
      res.json({ ok: true });
    },
  );
}
