import type { Express, Request, Response } from 'express';

import { createPptAgentRevisionDelivery } from '../../ppt-agent.js';
import { getAuthContext } from '../../auth-routes.js';
import { getAiConfig, getProject, type SqliteDb } from '../../db.js';
import { createPptArtifactStore } from '../artifacts/ppt-artifact-store.js';
import { createPptRevisionStore } from '../artifacts/ppt-revision-store.js';
import { createPptRevisionSnapshot, planPptRevisionSnapshot, withPptRevisionFiles } from '../ppt/revision.js';
import { createPptBillingPort } from '../billing/ppt-billing.js';
import { generateAiText } from '../providers/text-provider.js';
import { createPptWorkflowRunner } from '../workflows/ppt-workflow.js';

type SendApiError = (res: Response, status: number, code: string, message: string, init?: Record<string, unknown>) => Response;

export interface RegisterPptAgentRouteDeps {
  db: SqliteDb;
  projectsRoot: string;
  sendApiError: SendApiError;
}

export function registerPptAgentRoute(app: Express, deps: RegisterPptAgentRouteDeps): void {
  const { db, projectsRoot, sendApiError } = deps;
  const pptWorkflow = createPptWorkflowRunner();
  const pptArtifacts = createPptArtifactStore({ projectsRoot });
  const pptRevisions = createPptRevisionStore({ db });
  const pptBilling = createPptBillingPort({ db });

  app.post('/api/projects/:id/ppt-agent', async (req, res) => {
    let savedPptxName: string | null = null;
    let savedPreviewName: string | null = null;
    let createdRevision: { artifactId: string; revisionId: string } | null = null;
    try {
      const owner = requireProjectOwner(req, res, db);
      if (!owner) return;
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      if (!prompt) return sendApiError(res, 400, 'BAD_REQUEST', '请输入要生成 PPT 的需求');

      const cfg = getAiConfig(db);
      const billingPreflight = pptBilling.preflight(owner.user.userId, cfg);
      if (billingPreflight.ok === false) return res.status(billingPreflight.status).json(billingPreflight.body);
      if (cfg?.enabled && (!cfg.apiKey || !cfg.baseUrl || !cfg.model)) return sendApiError(res, 503, 'SERVICE_UNAVAILABLE', 'PPT 模型配置不完整，请联系管理员检查后重试');

      const planner = cfg?.enabled && cfg.apiKey && cfg.baseUrl && cfg.model
        ? async ({ systemPrompt, userPrompt }: { systemPrompt: string; userPrompt: string }) => generateAiText({
            config: { provider: cfg.provider, baseUrl: cfg.baseUrl, apiKey: cfg.apiKey, model: cfg.model },
            systemPrompt, userPrompt, maxTokens: 7000, temperature: 0.45, timeoutMs: 90000,
          })
        : null;
      const delivery = await pptWorkflow.run({ prompt, projectName: owner.project.name, planner });
      const { pptxFile, previewFile } = await pptArtifacts.writeDeck({ projectId: req.params.id, metadata: owner.project.metadata, delivery });
      savedPptxName = pptxFile.name;
      savedPreviewName = previewFile.name;

      const artifactId = pptRevisions.createArtifactId();
      const snapshot = createPptRevisionSnapshot({ artifactId, pptxFile: pptxFile.name, previewFile: previewFile.name, spec: delivery.spec });
      const revision = pptRevisions.create({ projectId: req.params.id, artifactId, userId: owner.user.userId, snapshot });
      createdRevision = { artifactId, revisionId: revision.id };

      const billingConsumed = pptBilling.consumeAfterArtifacts(owner.user.userId, billingPreflight.cost, {
        projectId: req.params.id, pptxFile: pptxFile.name, previewFile: previewFile.name,
        slideCount: delivery.checks.slideCount, language: delivery.spec.language,
      });
      if (billingConsumed.ok === false) {
        await cleanupNewRevision({ projectId: req.params.id, metadata: owner.project.metadata, pptArtifacts, pptRevisions, savedPptxName, savedPreviewName, createdRevision });
        savedPptxName = null;
        savedPreviewName = null;
        createdRevision = null;
        return res.status(billingConsumed.status).json(billingConsumed.body);
      }

      return res.json({
        ok: true, message: delivery.message, slideCount: delivery.checks.slideCount, language: delivery.spec.language,
        responseLanguage: delivery.responseLanguage, modelEnhanced: delivery.modelEnhanced,
        files: { pptx: pptxFile, preview: previewFile }, checks: delivery.checks,
        artifact: { id: artifactId, revisionId: revision.id },
      });
    } catch (err) {
      const owner = requireProjectOwner(req, res, db, { respond: false });
      if (owner) await cleanupNewRevision({ projectId: req.params.id, metadata: owner.project.metadata, pptArtifacts, pptRevisions, savedPptxName, savedPreviewName, createdRevision });
      const message = String((err as Error)?.message || err || '');
      if (/not a PPT generation task/i.test(message)) return sendApiError(res, 400, 'BAD_REQUEST', '请描述要生成的 PPT 主题、页数和风格');
      console.error('[ppt-agent] generation failed:', message);
      return sendApiError(res, 500, 'PPT_GENERATION_FAILED', 'PPT 生成失败，本次未扣费，请调整需求后重试');
    }
  });

  app.get('/api/projects/:id/ppt-artifacts/:artifactId/revisions', (req, res) => {
    const owner = requireProjectOwner(req, res, db);
    if (!owner) return;
    try {
      const revisions = pptRevisions.list({ projectId: req.params.id, artifactId: req.params.artifactId });
      return res.json({ ok: true, artifact: { id: req.params.artifactId }, revisions: revisions.map(serializeRevision) });
    } catch (err) {
      console.error('[ppt-agent] revision list failed:', err);
      return sendApiError(res, 500, 'PPT_REVISION_FAILED', 'Unable to read PPT revisions.');
    }
  });

  app.post('/api/projects/:id/ppt-artifacts/:artifactId/revise', async (req, res) => {
    let savedPptxName: string | null = null;
    let savedPreviewName: string | null = null;
    let createdRevision: { artifactId: string; revisionId: string } | null = null;
    try {
      const owner = requireProjectOwner(req, res, db);
      if (!owner) return;
      const revisionId = stringInput(req.body?.revisionId);
      const slideId = stringInput(req.body?.slideId);
      const instruction = stringInput(req.body?.instruction);
      if (!revisionId || !slideId || !instruction) return sendApiError(res, 400, 'BAD_REQUEST', 'revisionId, slideId, and instruction are required.');
      const source = pptRevisions.get({ projectId: req.params.id, artifactId: req.params.artifactId, revisionId });
      if (!source) return sendApiError(res, 404, 'NOT_FOUND', 'PPT artifact revision not found.');

      const cfg = getAiConfig(db);
      const billingPreflight = pptBilling.preflight(owner.user.userId, cfg);
      if (billingPreflight.ok === false) return res.status(billingPreflight.status).json(billingPreflight.body);
      if (cfg?.enabled && (!cfg.apiKey || !cfg.baseUrl || !cfg.model)) return sendApiError(res, 503, 'SERVICE_UNAVAILABLE', 'PPT model configuration is incomplete.');

      const planner = cfg?.enabled && cfg.apiKey && cfg.baseUrl && cfg.model
        ? async ({ systemPrompt, userPrompt }: { systemPrompt: string; userPrompt: string }) => generateAiText({
            config: { provider: cfg.provider, baseUrl: cfg.baseUrl, apiKey: cfg.apiKey, model: cfg.model },
            systemPrompt, userPrompt, maxTokens: 2500, temperature: 0.35, timeoutMs: 90000,
          })
        : null;
      const revisedSnapshot = await planPptRevisionSnapshot(source.snapshot, { slideId, instruction }, planner);
      const delivery = await createPptAgentRevisionDelivery({ spec: revisedSnapshot.spec });
      const { pptxFile, previewFile } = await pptArtifacts.writeDeck({ projectId: req.params.id, metadata: owner.project.metadata, delivery });
      savedPptxName = pptxFile.name;
      savedPreviewName = previewFile.name;
      const snapshot = withPptRevisionFiles(revisedSnapshot, { pptxFile: pptxFile.name, previewFile: previewFile.name });
      const revision = pptRevisions.create({ projectId: req.params.id, artifactId: req.params.artifactId, userId: owner.user.userId, snapshot });
      createdRevision = { artifactId: req.params.artifactId, revisionId: revision.id };

      const billingConsumed = pptBilling.consumeAfterArtifacts(owner.user.userId, billingPreflight.cost, {
        projectId: req.params.id, pptxFile: pptxFile.name, previewFile: previewFile.name,
        slideCount: delivery.checks.slideCount, language: delivery.spec.language,
      });
      if (billingConsumed.ok === false) {
        await cleanupNewRevision({ projectId: req.params.id, metadata: owner.project.metadata, pptArtifacts, pptRevisions, savedPptxName, savedPreviewName, createdRevision });
        savedPptxName = null;
        savedPreviewName = null;
        createdRevision = null;
        return res.status(billingConsumed.status).json(billingConsumed.body);
      }

      return res.json({ ok: true, artifact: { id: req.params.artifactId, revisionId: revision.id }, files: { pptx: pptxFile, preview: previewFile }, checks: delivery.checks });
    } catch (err) {
      const owner = requireProjectOwner(req, res, db, { respond: false });
      if (owner) await cleanupNewRevision({ projectId: req.params.id, metadata: owner.project.metadata, pptArtifacts, pptRevisions, savedPptxName, savedPreviewName, createdRevision });
      const message = String((err as Error)?.message || err || '');
      if (/PPT slide was not found|instruction is required/i.test(message)) return sendApiError(res, 400, 'BAD_REQUEST', message);
      console.error('[ppt-agent] revision failed:', message);
      return sendApiError(res, 500, 'PPT_REVISION_FAILED', 'PPT revision failed and was not charged.');
    }
  });

  app.post('/api/projects/:id/ppt-artifacts/:artifactId/revisions/:revisionId/rollback', (req, res) => {
    const owner = requireProjectOwner(req, res, db);
    if (!owner) return;
    try {
      const source = pptRevisions.get({ projectId: req.params.id, artifactId: req.params.artifactId, revisionId: req.params.revisionId });
      if (!source) return sendApiError(res, 404, 'NOT_FOUND', 'PPT artifact revision not found.');
      const revision = pptRevisions.create({ projectId: req.params.id, artifactId: req.params.artifactId, userId: owner.user.userId, snapshot: source.snapshot });
      return res.json({ ok: true, artifact: { id: req.params.artifactId, revisionId: revision.id }, revision: serializeRevision(revision) });
    } catch (err) {
      console.error('[ppt-agent] rollback failed:', err);
      return sendApiError(res, 500, 'PPT_REVISION_FAILED', 'Unable to roll back PPT revision.');
    }
  });
}

function requireProjectOwner(req: Request, res: Response, db: SqliteDb, options: { respond?: boolean } = {}) {
  const user = getAuthContext(req);
  if (!user) {
    if (options.respond !== false) res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return null;
  }
  const project = getProject(db, req.params.id, user.userId);
  if (!project) {
    if (options.respond !== false) res.status(404).json({ error: 'project not found' });
    return null;
  }
  return { user, project };
}

function stringInput(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function serializeRevision(revision: { id: string; versionNumber: number; createdAt: number; snapshot: { pptxFile: string; previewFile: string; slideIds: string[] } }) {
  return { id: revision.id, versionNumber: revision.versionNumber, createdAt: revision.createdAt, files: { pptx: revision.snapshot.pptxFile, preview: revision.snapshot.previewFile }, slideIds: revision.snapshot.slideIds };
}

async function cleanupNewRevision(input: {
  projectId: string;
  metadata: Parameters<ReturnType<typeof createPptArtifactStore>['cleanup']>[0]['metadata'];
  pptArtifacts: ReturnType<typeof createPptArtifactStore>;
  pptRevisions: ReturnType<typeof createPptRevisionStore>;
  savedPptxName: string | null;
  savedPreviewName: string | null;
  createdRevision: { artifactId: string; revisionId: string } | null;
}): Promise<void> {
  await input.pptArtifacts.cleanup({ projectId: input.projectId, metadata: input.metadata, names: [input.savedPptxName, input.savedPreviewName] });
  if (input.createdRevision) input.pptRevisions.delete({ projectId: input.projectId, artifactId: input.createdRevision.artifactId, revisionId: input.createdRevision.revisionId });
}
