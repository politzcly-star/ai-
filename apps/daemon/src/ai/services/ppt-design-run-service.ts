import { getAiConfig, type SqliteDb } from '../../db.js';
import { createPptArtifactStore, type PptArtifactStore } from '../artifacts/ppt-artifact-store.js';
import { createPptRevisionStore, type PptRevisionStore } from '../artifacts/ppt-revision-store.js';
import { createPptRevisionSnapshot } from '../ppt/revision.js';
import { generateAiText } from '../providers/text-provider.js';
import { createPptWorkflowRunner, type PptWorkflowRunner } from '../workflows/ppt-workflow.js';
import { createPptBillingPort, type PptBillingPort } from '../billing/ppt-billing.js';

export type PptGenerationStage = 'brief_analyzed' | 'outline_planned' | 'slides_planned' | 'rendered' | 'quality_checked' | 'persisted';

export type PptGenerationPreflight =
  | { ok: true; cost: number; planner: Parameters<PptWorkflowRunner['run']>[0]['planner'] }
  | { ok: false; status: number; body: Record<string, unknown> };

export type PptGenerationResult =
  | { status: 'completed'; delivery: Awaited<ReturnType<PptWorkflowRunner['run']>>; pptxFile: { name: string }; previewFile: { name: string }; artifactId: string; revisionId: string }
  | { status: 'cancelled' }
  | { status: 'billing_failed'; httpStatus: number; body: Record<string, unknown> };

export interface PptDesignRunService {
  preflight(userId: string): PptGenerationPreflight;
  generate(input: {
    projectId: string;
    userId: string;
    projectName?: string | null;
    metadata: Parameters<PptArtifactStore['writeDeck']>[0]['metadata'];
    prompt: string;
    preflight: Extract<PptGenerationPreflight, { ok: true }>;
    isCancelled?: () => boolean;
    beginPersistence?: () => boolean;
    onStage?: (stage: PptGenerationStage) => void;
  }): Promise<PptGenerationResult>;
}

export function createPptDesignRunService(deps: {
  db: SqliteDb;
  projectsRoot: string;
  workflow?: PptWorkflowRunner;
  artifacts?: PptArtifactStore;
  revisions?: PptRevisionStore;
  billing?: PptBillingPort;
}): PptDesignRunService {
  const workflow = deps.workflow ?? createPptWorkflowRunner();
  const artifacts = deps.artifacts ?? createPptArtifactStore({ projectsRoot: deps.projectsRoot });
  const revisions = deps.revisions ?? createPptRevisionStore({ db: deps.db });
  const billing = deps.billing ?? createPptBillingPort({ db: deps.db });

  return {
    preflight(userId) {
      const cfg = getAiConfig(deps.db);
      const billingPreflight = billing.preflight(userId, cfg);
      if (billingPreflight.ok === false) return billingPreflight;
      if (cfg?.enabled && (!cfg.apiKey || !cfg.baseUrl || !cfg.model)) {
        return { ok: false, status: 503, body: { error: { code: 'SERVICE_UNAVAILABLE', message: 'PPT 模型配置不完整，请联系管理员检查后重试' } } };
      }
      const planner = cfg?.enabled && cfg.apiKey && cfg.baseUrl && cfg.model
        ? async ({ systemPrompt, userPrompt }: { systemPrompt: string; userPrompt: string }) => generateAiText({
            config: { provider: cfg.provider, baseUrl: cfg.baseUrl, apiKey: cfg.apiKey, model: cfg.model },
            systemPrompt, userPrompt, maxTokens: 7000, temperature: 0.45, timeoutMs: 90000,
          })
        : null;
      return { ok: true, cost: billingPreflight.cost, planner };
    },

    async generate(input) {
      let savedPptxName: string | null = null;
      let savedPreviewName: string | null = null;
      let createdRevision: { artifactId: string; revisionId: string } | null = null;
      const cancelled = () => input.isCancelled?.() === true;
      const stage = (value: PptGenerationStage) => input.onStage?.(value);

      if (cancelled()) return { status: 'cancelled' };
      stage('brief_analyzed');
      if (cancelled()) return { status: 'cancelled' };
      stage('outline_planned');

      try {
        const delivery = await workflow.run({ prompt: input.prompt, projectName: input.projectName, planner: input.preflight.planner });
        if (cancelled()) return { status: 'cancelled' };
        stage('slides_planned');
        stage('rendered');
        stage('quality_checked');
        if (cancelled() || input.beginPersistence?.() === false) return { status: 'cancelled' };

        const { pptxFile, previewFile } = await artifacts.writeDeck({ projectId: input.projectId, metadata: input.metadata, delivery });
        savedPptxName = pptxFile.name;
        savedPreviewName = previewFile.name;
        const artifactId = revisions.createArtifactId();
        const snapshot = createPptRevisionSnapshot({ artifactId, pptxFile: pptxFile.name, previewFile: previewFile.name, spec: delivery.spec });
        const revision = revisions.create({ projectId: input.projectId, artifactId, userId: input.userId, snapshot });
        createdRevision = { artifactId, revisionId: revision.id };
        const billingConsumed = billing.consumeAfterArtifacts(input.userId, input.preflight.cost, {
          projectId: input.projectId, pptxFile: pptxFile.name, previewFile: previewFile.name,
          slideCount: delivery.checks.slideCount, language: delivery.spec.language,
        });
        if (billingConsumed.ok === false) {
          await cleanup();
          return { status: 'billing_failed', httpStatus: billingConsumed.status, body: billingConsumed.body };
        }
        stage('persisted');
        return { status: 'completed', delivery, pptxFile, previewFile, artifactId, revisionId: revision.id };
      } catch (error) {
        await cleanup();
        throw error;
      }

      async function cleanup(): Promise<void> {
        await artifacts.cleanup({ projectId: input.projectId, metadata: input.metadata, names: [savedPptxName, savedPreviewName] });
        if (createdRevision) revisions.delete({ projectId: input.projectId, artifactId: createdRevision.artifactId, revisionId: createdRevision.revisionId });
      }
    },
  };
}
