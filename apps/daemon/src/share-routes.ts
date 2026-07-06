import express from 'express';
import type { Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import type { SqliteDb } from './db.js';
import {
  createSharedLink,
  getSharedLinkByToken,
  getActiveShareLink,
  incrementSharedLinkViewCount,
  deactivateSharedLink,
} from './db.js';
import { getProject, listMessages, listConversations } from './db.js';
import { getAuthContext } from './auth-routes.js';
import { hashPassword, verifyPassword } from './auth.js';

const router: ReturnType<typeof express.Router> = express.Router();

function generateShareToken(): string {
  return randomBytes(32).toString('base64url');
}

function getBaseUrl(req: Request): string {
  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const host = req.get('host');
  const proto = forwardedProto || (host === 'ai.taolong.com' ? 'https' : req.protocol || 'http');
  if (!host) return 'http://localhost';
  return `${proto}://${host}`;
}

interface CreateShareLinkBody {
  password?: string;
  expiresInHours?: number;
  maxViews?: number;
}

interface VerifyPasswordBody {
  password: string;
}

// POST /api/projects/:id/share — create share link
router.post('/projects/:id/share', async (req: Request, res: Response) => {
  const user = getAuthContext(req);
  if (!user) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  const id = req.params.id ?? '';
  if (!id) {
    res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Project ID required' } });
    return;
  }
  const body = req.body as CreateShareLinkBody;

  // Verify project exists and belongs to user
  const project = getProject(req.app.locals.db as SqliteDb, id, user.userId);
  if (!project) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
    return;
  }

  try {
    const token = generateShareToken();
    const db = req.app.locals.db as SqliteDb;

    // Deactivate any existing share links for this project
    deactivateSharedLink(db, id, user.userId);

    let passwordHash: string | null = null;
    if (body.password) {
      passwordHash = await hashPassword(body.password);
    }

    let expiresAt: number | null = null;
    if (body.expiresInHours && body.expiresInHours > 0) {
      expiresAt = Date.now() + body.expiresInHours * 60 * 60 * 1000;
    }

    const shareLink = createSharedLink(db, {
      projectId: id,
      createdBy: user.userId,
      token,
      passwordHash,
      expiresAt,
      maxViews: body.maxViews && body.maxViews > 0 ? body.maxViews : null,
    });

    const baseUrl = getBaseUrl(req);
    const shareUrl = `${baseUrl}/embed/${token}`;

    res.status(201).json({
      shareUrl,
      token,
      expiresAt: shareLink.expiresAt,
      maxViews: shareLink.maxViews,
    });
  } catch (err) {
    console.error('[share/create]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create share link' } });
  }
});

// GET /api/projects/:id/share — get share link info
router.get('/projects/:id/share', (req: Request, res: Response) => {
  const user = getAuthContext(req);
  if (!user) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  const id = req.params.id ?? '';
  const db = req.app.locals.db as SqliteDb;

  // Verify project exists and belongs to user
  const project = getProject(db, id, user.userId);
  if (!project) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
    return;
  }

  const shareLink = getActiveShareLink(db, id);
  if (!shareLink) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'No share link found' } });
    return;
  }

  const baseUrl = getBaseUrl(req);
  res.json({
    shareUrl: `${baseUrl}/embed/${shareLink.token}`,
    token: shareLink.token,
    expiresAt: shareLink.expiresAt,
    maxViews: shareLink.maxViews,
    viewCount: shareLink.viewCount,
    isActive: shareLink.isActive,
    hasPassword: shareLink.passwordHash !== null,
    createdAt: shareLink.createdAt,
  });
});

// DELETE /api/projects/:id/share — revoke share link
router.delete('/projects/:id/share', (req: Request, res: Response) => {
  const user = getAuthContext(req);
  if (!user) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  const id = req.params.id ?? '';
  const db = req.app.locals.db as SqliteDb;

  // Verify project exists and belongs to user
  const project = getProject(db, id, user.userId);
  if (!project) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
    return;
  }

  const success = deactivateSharedLink(db, id, user.userId);
  res.json({ success });
});

// GET /api/shared/:token — access shared project (public)
router.get('/shared/:token', async (req: Request, res: Response) => {
  const { token } = req.params;
  const db = req.app.locals.db as SqliteDb;

  const shareLink = getSharedLinkByToken(db, token ?? '');
  if (!shareLink || !shareLink.isActive) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Share link not found or expired' } });
    return;
  }

  // Check expiry
  if (shareLink.expiresAt && shareLink.expiresAt < Date.now()) {
    res.status(410).json({ error: { code: 'EXPIRED', message: 'Share link has expired' } });
    return;
  }

  // Check max views
  if (shareLink.maxViews && shareLink.viewCount >= shareLink.maxViews) {
    res.status(410).json({ error: { code: 'MAX_VIEWS_REACHED', message: 'Share link view limit reached' } });
    return;
  }

  // Check if password protected
  if (shareLink.passwordHash) {
    res.json({
      requiresPassword: true,
      projectId: shareLink.projectId,
    });
    return;
  }

  // Increment view count
  incrementSharedLinkViewCount(db, shareLink.id);

  // Get project data
  const project = getProject(db, shareLink.projectId, shareLink.createdBy);
  if (!project) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
    return;
  }

  // Get conversations and latest message for preview
  const conversations = listConversations(db, project.id);
  const latestConversation = conversations[0];
  let previewData: {
    project: typeof project;
    conversation?: {
      id: string;
      title: string | null;
      messages: unknown[];
    };
  } = { project };

  if (latestConversation) {
    const messages = listMessages(db, latestConversation.id);
    previewData.conversation = {
      id: latestConversation.id,
      title: latestConversation.title,
      messages: messages.slice(-10), // Last 10 messages for preview
    };
  }

  res.json({
    requiresPassword: false,
    ...previewData,
  });
});

// POST /api/shared/:token — verify password for protected share
router.post('/shared/:token', async (req: Request, res: Response) => {
  const { token } = req.params;
  const body = req.body as VerifyPasswordBody;
  const db = req.app.locals.db as SqliteDb;

  if (!body.password) {
    res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Password is required' } });
    return;
  }

  const shareLink = getSharedLinkByToken(db, token ?? '');
  if (!shareLink || !shareLink.isActive) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Share link not found or expired' } });
    return;
  }

  // Check expiry
  if (shareLink.expiresAt && shareLink.expiresAt < Date.now()) {
    res.status(410).json({ error: { code: 'EXPIRED', message: 'Share link has expired' } });
    return;
  }

  // Check max views
  if (shareLink.maxViews && shareLink.viewCount >= shareLink.maxViews) {
    res.status(410).json({ error: { code: 'MAX_VIEWS_REACHED', message: 'Share link view limit reached' } });
    return;
  }

  // Verify password
  if (!shareLink.passwordHash) {
    res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Share link is not password protected' } });
    return;
  }

  const valid = await verifyPassword(body.password, shareLink.passwordHash);
  if (!valid) {
    res.status(401).json({ error: { code: 'INVALID_PASSWORD', message: 'Invalid password' } });
    return;
  }

  // Increment view count
  incrementSharedLinkViewCount(db, shareLink.id);

  // Get project data
  const project = getProject(db, shareLink.projectId, shareLink.createdBy);
  if (!project) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
    return;
  }

  // Get conversations and latest message for preview
  const conversations = listConversations(db, project.id);
  const latestConversation = conversations[0];
  let previewData: {
    project: typeof project;
    conversation?: {
      id: string;
      title: string | null;
      messages: unknown[];
    };
  } = { project };

  if (latestConversation) {
    const messages = listMessages(db, latestConversation.id);
    previewData.conversation = {
      id: latestConversation.id,
      title: latestConversation.title,
      messages: messages.slice(-10),
    };
  }

  res.json({
    success: true,
    ...previewData,
  });
});

// GET /api/embed/:token - serve embed view (no auth required, stripped UI)
router.get('/embed/:token', async (req: Request, res: Response) => {
  const { token } = req.params;
  const db = req.app.locals.db as SqliteDb;

  const shareLink = getSharedLinkByToken(db, token ?? '');
  if (!shareLink || !shareLink.isActive) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Share link not found or expired' } });
    return;
  }

  // Check expiry
  if (shareLink.expiresAt && shareLink.expiresAt < Date.now()) {
    res.status(410).json({ error: { code: 'EXPIRED', message: 'Share link has expired' } });
    return;
  }

  // Check max views
  if (shareLink.maxViews && shareLink.viewCount >= shareLink.maxViews) {
    res.status(410).json({ error: { code: 'MAX_VIEWS_REACHED', message: 'Share link view limit reached' } });
    return;
  }

  // Check if password protected - embed requires password
  if (shareLink.passwordHash) {
    res.status(403).json({ error: { code: 'PASSWORD_REQUIRED', message: 'Embed requires password' } });
    return;
  }

  // Increment view count
  incrementSharedLinkViewCount(db, shareLink.id);

  // Get project data
  const project = getProject(db, shareLink.projectId, shareLink.createdBy);
  if (!project) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
    return;
  }

  const theme = (req.query.theme as string) || 'light';
  const baseUrl = getBaseUrl(req);

  // Return minimal HTML for embed view
  res.send(`<!DOCTYPE html>
<html lang="zh-CN" data-theme="${theme}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${project.name || 'Design'} - 淘龙</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    :root {
      --bg: #ffffff;
      --text: #1a1a1a;
      --border: #e5e5e5;
      --accent: #ff6b35;
    }
    [data-theme="dark"] {
      --bg: #1a1a1a;
      --text: #ffffff;
      --border: #333333;
    }
    html, body {
      height: 100%;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
    .embed-container {
      display: flex;
      flex-direction: column;
      height: 100vh;
    }
    .embed-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 16px;
      border-bottom: 1px solid var(--border);
      background: var(--bg);
      min-height: 48px;
    }
    .embed-title {
      font-size: 14px;
      font-weight: 500;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 60%;
    }
    .embed-brand {
      font-size: 12px;
      color: #888;
    }
    .embed-brand a {
      color: var(--accent);
      text-decoration: none;
    }
    .embed-content {
      flex: 1;
      overflow: auto;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .embed-content iframe {
      width: 100%;
      height: 100%;
      border: none;
    }
    .embed-placeholder {
      text-align: center;
      padding: 40px;
      color: #888;
    }
    .embed-placeholder h3 {
      font-size: 18px;
      margin-bottom: 8px;
      color: var(--text);
    }
    .embed-placeholder p {
      font-size: 14px;
    }
    .embed-fullscreen {
      background: none;
      border: none;
      cursor: pointer;
      padding: 6px;
      color: var(--text);
      opacity: 0.6;
      transition: opacity 0.2s;
    }
    .embed-fullscreen:hover {
      opacity: 1;
    }
  </style>
</head>
<body>
  <div class="embed-container">
    <header class="embed-header">
      <span class="embed-title">${project.name || 'Design'}</span>
      <div class="embed-brand">
        <a href="${baseUrl}" target="_blank">由 淘龙 创建</a>
      </div>
    </header>
    <div class="embed-content">
      <iframe 
        src="${baseUrl}/embed/${token}/artifact?theme=${theme}" 
        allow="fullscreen"
        sandbox="allow-scripts allow-same-origin allow-forms"
      ></iframe>
    </div>
  </div>
</body>
</html>`);
});

// GET /api/embed/:token/artifact - returns artifact data for embed view
router.get('/embed/:token/artifact', async (req: Request, res: Response) => {
  const { token } = req.params;
  const db = req.app.locals.db as SqliteDb;

  const shareLink = getSharedLinkByToken(db, token ?? '');
  if (!shareLink || !shareLink.isActive) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Share link not found or expired' } });
    return;
  }

  // Check expiry
  if (shareLink.expiresAt && shareLink.expiresAt < Date.now()) {
    res.status(410).json({ error: { code: 'EXPIRED', message: 'Share link has expired' } });
    return;
  }

  // Check max views
  if (shareLink.maxViews && shareLink.viewCount >= shareLink.maxViews) {
    res.status(410).json({ error: { code: 'MAX_VIEWS_REACHED', message: 'Share link view limit reached' } });
    return;
  }

  // Check if password protected
  if (shareLink.passwordHash) {
    res.status(403).json({ error: { code: 'PASSWORD_REQUIRED', message: 'Embed requires password' } });
    return;
  }

  // Get project data
  const project = getProject(db, shareLink.projectId, shareLink.createdBy);
  if (!project) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
    return;
  }

  // Get conversations and latest message
  const conversations = listConversations(db, project.id);
  const latestConversation = conversations[0];
  let previewData: {
    project: typeof project;
    conversation?: {
      id: string;
      title: string | null;
      messages: unknown[];
    };
  } = { project };

  if (latestConversation) {
    const messages = listMessages(db, latestConversation.id);
    previewData.conversation = {
      id: latestConversation.id,
      title: latestConversation.title,
      messages: messages.slice(-10),
    };
  }

  res.json({
    ...previewData,
  });
});

export { router as shareRouter };
