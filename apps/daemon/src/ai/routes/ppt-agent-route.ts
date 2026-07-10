import type { Express, Response } from 'express';
import { generateAiText } from '../providers/text-provider.js';
import { getAuthContext } from '../../auth-routes.js';
import {
  getAiConfig,
  getProject,
  type SqliteDb,
} from '../../db.js';
import { createPptArtifactStore } from '../artifacts/ppt-artifact-store.js';
import { createPptBillingPort } from '../billing/ppt-billing.js';
import { createPptWorkflowRunner } from '../workflows/ppt-workflow.js';

type SendApiError = (
  res: Response,
  status: number,
  code: string,
  message: string,
  init?: Record<string, unknown>,
) => Response;

export interface RegisterPptAgentRouteDeps {
  db: SqliteDb;
  projectsRoot: string;
  sendApiError: SendApiError;
}

export function registerPptAgentRoute(app: Express, deps: RegisterPptAgentRouteDeps): void {
  const { db, projectsRoot: PROJECTS_DIR, sendApiError } = deps;
  const pptWorkflow = createPptWorkflowRunner();
  const pptArtifacts = createPptArtifactStore({ projectsRoot: PROJECTS_DIR });
  const pptBilling = createPptBillingPort({ db });

  app.post('/api/projects/:id/ppt-agent', async (req, res) => {
    let savedPptxName: string | null = null;
    let savedPreviewName: string | null = null;
    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      const project = getProject(db, req.params.id, user.userId);
      if (!project) {
        return res.status(404).json({ error: 'project not found' });
      }
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      if (!prompt) {
        return sendApiError(res, 400, 'BAD_REQUEST', '请输入要生成 PPT 的需求');
      }

      const cfg = getAiConfig(db);
      const billingPreflight = pptBilling.preflight(user.userId, cfg);
      if (billingPreflight.ok === false) {
        return res.status(billingPreflight.status).json(billingPreflight.body);
      }

      if (cfg?.enabled && (!cfg.apiKey || !cfg.baseUrl || !cfg.model)) {
        return sendApiError(res, 503, 'SERVICE_UNAVAILABLE', 'PPT 模型配置不完整，请联系管理员检查后重试');
      }

      const planner = cfg?.enabled && cfg.apiKey && cfg.baseUrl && cfg.model
        ? async ({ systemPrompt, userPrompt }) => generateAiText({
            config: {
              provider: cfg.provider,
              baseUrl: cfg.baseUrl,
              apiKey: cfg.apiKey,
              model: cfg.model,
            },
            systemPrompt,
            userPrompt,
            maxTokens: 7000,
            temperature: 0.45,
            timeoutMs: 90000,
          })
        : null;

      const delivery = await pptWorkflow.run({
        prompt,
        projectName: project.name,
        planner,
      });
      const { pptxFile, previewFile } = await pptArtifacts.writeDeck({
        projectId: req.params.id,
        metadata: project.metadata,
        delivery,
      });
      savedPptxName = pptxFile.name;
      savedPreviewName = previewFile.name;

      const billingConsumed = pptBilling.consumeAfterArtifacts(user.userId, billingPreflight.cost, {
        projectId: req.params.id,
        pptxFile: pptxFile.name,
        previewFile: previewFile.name,
        slideCount: delivery.checks.slideCount,
        language: delivery.spec.language,
      });
      if (billingConsumed.ok === false) {
        await pptArtifacts.cleanup({
          projectId: req.params.id,
          metadata: project.metadata,
          names: [pptxFile.name, previewFile.name],
        });
        savedPptxName = null;
        savedPreviewName = null;
        return res.status(billingConsumed.status).json(billingConsumed.body);
      }

      res.json({
        ok: true,
        message: delivery.message,
        slideCount: delivery.checks.slideCount,
        language: delivery.spec.language,
        responseLanguage: delivery.responseLanguage,
        modelEnhanced: delivery.modelEnhanced,
        files: {
          pptx: pptxFile,
          preview: previewFile,
        },
        checks: delivery.checks,
      });
    } catch (err) {
      const cleanupProject = getAuthContext(req)
        ? getProject(db, req.params.id, getAuthContext(req).userId)
        : null;
      if (cleanupProject) {
        await pptArtifacts.cleanup({
          projectId: req.params.id,
          metadata: cleanupProject.metadata,
          names: [savedPptxName, savedPreviewName],
        });
      }
      const message = String(err?.message || err || '');
      if (/not a PPT generation task/i.test(message)) {
        return sendApiError(res, 400, 'BAD_REQUEST', '请描述要生成的 PPT 主题、页数和风格');
      }
      console.error('[ppt-agent] generation failed:', message);
      return sendApiError(res, 500, 'PPT_GENERATION_FAILED', 'PPT 生成失败，本次未扣费，请调整需求后重试');
    }
  });
}
