import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import { getAuthContext } from './auth-routes.js';
import { verifyPassword } from './auth.js';
import {
  getUserExportedData,
  anonymizeUserAccount,
  listPointTransactions,
  listProjects,
  listConversations,
  listTemplates,
  getUserById,
} from './db.js';

export function buildUserRouter(db: SqliteDb): ReturnType<typeof express.Router> {
  const router = express.Router();

  // POST /api/user/export - Export all user data as JSON
  router.post('/export', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }

    try {
      const data = getUserExportedData(db, user.userId, 'all');
      const json = JSON.stringify(data, null, 2);
      const filename = `taolong-export-${new Date().toISOString().slice(0, 10)}.json`;

      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', Buffer.byteLength(json));
      res.send(json);
    } catch (err) {
      console.error('[user/export]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to export data' } });
    }
  });

  // DELETE /api/user/account - Delete/anonymize user account
  router.delete('/account', async (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }

    try {
      const { password } = req.body as { password?: string };
      if (!password) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Password is required' } });
        return;
      }

      // Verify password
      const userRecord = getUserById(db, user.userId);
      if (!userRecord) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found' } });
        return;
      }

      const valid = await verifyPassword(password, userRecord.passwordHash);
      if (!valid) {
        res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Incorrect password' } });
        return;
      }

      // Anonymize user account (keep point transactions for audit)
      anonymizeUserAccount(db, user.userId);

      res.json({ message: 'Account has been anonymized successfully' });
    } catch (err) {
      console.error('[user/account]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete account' } });
    }
  });

  // GET /api/user/export-preview - Preview what data will be exported
  router.get('/export-preview', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }

    try {
      const projects = listProjects(db, user.userId);
      const templates = listTemplates(db, user.userId);
      const transactions = listPointTransactions(db, user.userId, 1000, 0);
      const projectIds = projects.map((p) => p.id);
      const convCounts = projectIds.map((pid) => listConversations(db, pid).length);
      const totalConversations = convCounts.reduce((a, b) => a + b, 0);

      res.json({
        items: [
          { type: 'profile', label: '用户资料 (User Profile)', count: 1 },
          { type: 'projects', label: '项目 (Projects)', count: projects.length },
          { type: 'conversations', label: '对话 (Conversations)', count: totalConversations },
          { type: 'templates', label: '模板 (Templates)', count: templates.length },
          { type: 'transactions', label: '积分记录 (Point Transactions)', count: transactions.length },
        ],
      });
    } catch (err) {
      console.error('[user/export-preview]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get export preview' } });
    }
  });

  return router;
}
