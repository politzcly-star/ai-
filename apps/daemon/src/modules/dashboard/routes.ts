import type { Express } from 'express';
import type { SqliteDb } from '../../db.js';
import { getProject, updateProject } from '../../db.js';
import { getAuthContext } from '../../auth-routes.js';
import { generateDashboardArtifact } from './workflow.js';

export function registerDashboardRoutes(app: Express, options: { db: SqliteDb; projectsRoot: string }): void {
  app.post('/api/projects/:id/dashboard/generate', async (req, res) => {
    const user = getAuthContext(req);
    if (!user) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    const project = getProject(options.db, req.params.id, user.userId);
    if (!project) return res.status(404).json({ error: { code: 'PROJECT_NOT_FOUND', message: 'Project not found' } });
    if (project.metadata?.kind !== 'dashboard') return res.status(400).json({ error: { code: 'DASHBOARD_PROJECT_REQUIRED', message: 'This project is not a dashboard.' } });
    try {
      const artifact = await generateDashboardArtifact({
        projectsRoot: options.projectsRoot,
        projectId: project.id,
        projectName: project.name,
        brief: project.metadata.dashboardBrief ?? '',
        metadata: project.metadata,
      });
      const metadata = { ...project.metadata, dashboardGeneration: { status: 'succeeded' as const, artifact: artifact.name } };
      const updated = updateProject(options.db, project.id, user.userId, { metadata });
      return res.json({ artifact: artifact.name, metadata: updated?.metadata ?? metadata });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Dashboard generation failed. Please retry.';
      updateProject(options.db, project.id, user.userId, {
        metadata: { ...project.metadata, dashboardGeneration: { status: 'failed', error: message } },
      });
      return res.status(500).json({ error: { code: 'DASHBOARD_GENERATION_FAILED', message } });
    }
  });
}
