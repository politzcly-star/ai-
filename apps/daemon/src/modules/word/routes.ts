import type { Express } from 'express';
import type { SqliteDb } from '../../db.js';
import { getProject, updateProject } from '../../db.js';
import { getAuthContext } from '../../auth-routes.js';
import { generateWordArtifacts } from './workflow.js';
import { getAiConfig } from '../../db.js';
import { createWordReportPlanComposer } from './report-plan.js';
import { createAiTextProvider } from '../../ai/providers/text-provider.js';

export function registerWordRoutes(app: Express, options: { db: SqliteDb; projectsRoot: string }): void {
  app.post('/api/projects/:id/word/generate', async (req, res) => {
    const user = getAuthContext(req);
    if (!user) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    const project = getProject(options.db, req.params.id, user.userId);
    if (!project) return res.status(404).json({ error: { code: 'PROJECT_NOT_FOUND', message: 'Project not found' } });
    if (project.metadata?.kind !== 'word') return res.status(400).json({ error: { code: 'WORD_PROJECT_REQUIRED', message: 'This project is not a Word document.' } });
    try {
      const artifacts = await generateWordArtifacts({
        projectsRoot: options.projectsRoot,
        projectId: project.id,
        projectName: project.name,
        requirement: project.metadata.wordRequirement ?? '',
        styleId: project.metadata.wordStyleId === 'formal-report' ? 'formal-report' : 'business-brief',
        composer: (() => {
          const cfg = getAiConfig(options.db);
          return createWordReportPlanComposer(cfg?.enabled && cfg.apiKey && cfg.baseUrl && cfg.model
            ? createAiTextProvider({ provider: cfg.provider, apiKey: cfg.apiKey, baseUrl: cfg.baseUrl, model: cfg.model })
            : null);
        })(),
        metadata: project.metadata,
      });
      const metadata = {
        ...project.metadata,
        wordGeneration: {
          status: 'succeeded' as const,
          preview: artifacts.preview.name,
          document: artifacts.document.name,
        },
      };
      const updated = updateProject(options.db, project.id, user.userId, { metadata });
      return res.json({ preview: artifacts.preview.name, document: artifacts.document.name, metadata: updated?.metadata ?? metadata });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Word generation failed. Please retry.';
      updateProject(options.db, project.id, user.userId, {
        metadata: { ...project.metadata, wordGeneration: { status: 'failed', error: message } },
      });
      return res.status(500).json({ error: { code: 'WORD_GENERATION_FAILED', message } });
    }
  });
}
