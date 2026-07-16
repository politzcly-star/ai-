import { getAiConfig, type SqliteDb } from '../../db.js';
import { createPptArtifactStore, type PptArtifactStore } from '../artifacts/ppt-artifact-store.js';
import { createPptRevisionStore, type PptRevisionStore } from '../artifacts/ppt-revision-store.js';
import { createPptRevisionSnapshot } from '../ppt/revision.js';
import { AiTextError, generateAiText } from '../providers/text-provider.js';
import { createPptWorkflowRunner, type PptWorkflowRunner } from '../workflows/ppt-workflow.js';
import { createPptBillingPort, type PptBillingPort } from '../billing/ppt-billing.js';
import type { AuditEventDraft } from '../shared/audit/audit-event.js';
import type { CustomerVisualSystemId } from '../ppt/types.js';

export const PPT_INITIAL_GENERATION_PROVIDER_TIMEOUT_MS = 600_000;

export type PptDesignRunFailureCode =
  | 'PROVIDER_TIMEOUT'
  | 'PROVIDER_RATE_LIMITED'
  | 'INVALID_MODEL_OUTPUT'
  | 'RENDER_FAILED'
  | 'CANCELLED';

export class PptDesignRunError extends Error {
  constructor(readonly code: Exclude<PptDesignRunFailureCode, 'CANCELLED'>, cause?: unknown) {
    const causeMessage = cause instanceof Error ? cause.message : '';
    super(causeMessage || code, cause === undefined ? undefined : { cause });
    this.name = 'PptDesignRunError';
  }
}

export type PptGenerationStage = 'brief_analyzed' | 'outline_planned' | 'slides_planned' | 'rendered' | 'quality_checked' | 'persisted';

export type PptGenerationPreflight =
  | {
      ok: true;
      cost: number;
      planner: Parameters<PptWorkflowRunner['run']>[0]['planner'];
      model: { provider: string; model: string } | null;
    }
  | { ok: false; status: number; body: Record<string, unknown> };

export type PptGenerationResult =
  | { status: 'completed'; delivery: Awaited<ReturnType<PptWorkflowRunner['run']>>; pptxFile: { name: string }; previewFile: { name: string }; artifactId: string; revisionId: string }
  | { status: 'cancelled' }
  | { status: 'billing_failed'; httpStatus: number; body: Record<string, unknown> };

export type PptDesignRunAuditDraft = Omit<AuditEventDraft, 'runId' | 'traceId' | 'spanId' | 'timestamp'>;

export interface PptDesignRunService {
  preflight(userId: string): PptGenerationPreflight;
  generate(input: {
    projectId: string;
    userId: string;
    projectName?: string | null;
    metadata: Parameters<PptArtifactStore['writeDeck']>[0]['metadata'];
    prompt: string;
    visualSystemId: CustomerVisualSystemId;
    preflight: Extract<PptGenerationPreflight, { ok: true }>;
    isCancelled?: () => boolean;
    beginPersistence?: () => boolean;
    onStage?: (stage: PptGenerationStage) => void;
    audit?: (event: PptDesignRunAuditDraft) => void;
    signal?: AbortSignal;
    deadlineAt?: number;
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
        ? async ({ systemPrompt, userPrompt, signal }: { systemPrompt: string; userPrompt: string; signal?: AbortSignal }) => generateAiText({
            config: { provider: cfg.provider, baseUrl: cfg.baseUrl, apiKey: cfg.apiKey, model: cfg.model },
            systemPrompt, userPrompt, maxTokens: 7000, temperature: 0.45, timeoutMs: PPT_INITIAL_GENERATION_PROVIDER_TIMEOUT_MS,
            ...(signal ? { signal } : {}),
          })
        : null;
      return {
        ok: true,
        cost: billingPreflight.cost,
        planner,
        model: planner && cfg ? { provider: cfg.provider, model: cfg.model } : null,
      };
    },

    async generate(input) {
      let savedPptxName: string | null = null;
      let savedPreviewName: string | null = null;
      let createdRevision: { artifactId: string; revisionId: string } | null = null;
      const cancelled = () => input.isCancelled?.() === true || input.signal?.reason === 'CANCELLED';
      const deadlineExpired = () => input.deadlineAt !== undefined && Date.now() >= input.deadlineAt;
      const throwIfDeadlineExpired = () => {
        if (deadlineExpired()) {
          throw new PptDesignRunError('PROVIDER_TIMEOUT');
        }
        if (input.signal?.aborted && !cancelled()) throw classifyFailure(input.signal.reason, input.signal);
      };
      const stage = (value: PptGenerationStage) => input.onStage?.(value);
      const audit = (event: PptDesignRunAuditDraft) => input.audit?.(event);

      if (cancelled()) return { status: 'cancelled' };
      throwIfDeadlineExpired();
      stage('brief_analyzed');
      if (cancelled()) return { status: 'cancelled' };
      throwIfDeadlineExpired();

      try {
        audit({
          category: 'tool_permission',
          eventName: 'tool_permission.provider',
          decision: input.preflight.model ? 'allowed' : 'skipped',
          metadata: {
            adapter: 'ppt_workflow',
            provider: input.preflight.model?.provider ?? null,
            model: input.preflight.model?.model ?? null,
          },
        });
        const modelStartedAt = Date.now();
        let delivery: Awaited<ReturnType<PptWorkflowRunner['run']>>;
        try {
          delivery = await workflow.run({ prompt: input.prompt, projectName: input.projectName, planner: input.preflight.planner, visualSystemId: input.visualSystemId, signal: input.signal, deadlineAt: input.deadlineAt, fallbackOnPlannerError: true });
          audit({
            category: 'model_call',
            eventName: 'model_call.ppt_planner',
            decision: input.preflight.model ? 'completed' : 'skipped',
            metadata: {
              provider: input.preflight.model?.provider ?? null,
              model: input.preflight.model?.model ?? null,
              promptChars: input.prompt.length,
              promptBytes: Buffer.byteLength(input.prompt, 'utf8'),
              visualSystemId: input.visualSystemId,
              plannerOutcome: delivery.plannerFallback
                ? 'fallback'
                : delivery.modelEnhanced
                  ? 'accepted'
                  : 'skipped',
              fallbackReason: delivery.plannerFallback?.reason ?? null,
            },
            durationMs: Date.now() - modelStartedAt,
            inputTokens: null,
            outputTokens: null,
            cachedTokens: null,
            costPoints: input.preflight.cost,
          });
        } catch (error) {
          const wasCancelled = cancelled();
          audit({
            category: 'model_call',
            eventName: 'model_call.ppt_planner',
            decision: wasCancelled ? 'cancelled' : 'failed',
            metadata: {
              provider: input.preflight.model?.provider ?? null,
              model: input.preflight.model?.model ?? null,
              promptChars: input.prompt.length,
              promptBytes: Buffer.byteLength(input.prompt, 'utf8'),
              reason: wasCancelled ? 'cancelled' : workflowFailureReason(error, input.signal),
            },
            durationMs: Date.now() - modelStartedAt,
            inputTokens: null,
            outputTokens: null,
            cachedTokens: null,
            costPoints: input.preflight.cost,
          });
          if (wasCancelled) return { status: 'cancelled' };
          throw classifyFailure(error, input.signal);
        }
        if (cancelled()) return { status: 'cancelled' };
        throwIfDeadlineExpired();
        stage('outline_planned');
        stage('slides_planned');
        stage('rendered');
        stage('quality_checked');
        const slideCount = delivery.checks.slideCount;
        if (!Number.isInteger(slideCount) || slideCount < 1 || slideCount > 40) {
          audit({
            category: 'boundary',
            eventName: 'boundary.slide_count.rejected',
            decision: 'rejected',
            metadata: { slideCount, reason: 'slide_count_out_of_range' },
          });
          throw new Error('PPT slide count outside supported range');
        }
        audit({
          category: 'boundary',
          eventName: 'boundary.slide_count.accepted',
          decision: 'accepted',
          metadata: { slideCount },
        });
        if (cancelled()) return { status: 'cancelled' };
        throwIfDeadlineExpired();
        if (input.beginPersistence?.() === false) return { status: 'cancelled' };
        throwIfDeadlineExpired();

        audit({
          category: 'tool_permission',
          eventName: 'tool_permission.artifact_writer',
          decision: 'allowed',
          metadata: { adapter: 'ppt_artifact_store' },
        });
        const { pptxFile, previewFile } = await artifacts.writeDeck({ projectId: input.projectId, metadata: input.metadata, delivery });
        savedPptxName = pptxFile.name;
        savedPreviewName = previewFile.name;
        throwIfDeadlineExpired();
        const artifactId = revisions.createArtifactId();
        const snapshot = createPptRevisionSnapshot({ artifactId, pptxFile: pptxFile.name, previewFile: previewFile.name, spec: delivery.spec });
        const revision = revisions.create({ projectId: input.projectId, artifactId, userId: input.userId, snapshot });
        createdRevision = { artifactId, revisionId: revision.id };
        throwIfDeadlineExpired();
        audit({
          category: 'artifact',
          eventName: 'artifact.persisted',
          decision: 'completed',
          metadata: { artifactId, revisionId: revision.id, fileCount: 2, slideCount },
        });
        audit({
          category: 'tool_permission',
          eventName: 'tool_permission.billing_adapter',
          decision: 'allowed',
          metadata: { adapter: 'ppt_billing', pointsCost: input.preflight.cost },
          costPoints: input.preflight.cost,
        });
        throwIfDeadlineExpired();
        const billingMetadata = {
          projectId: input.projectId, pptxFile: pptxFile.name, previewFile: previewFile.name,
          slideCount: delivery.checks.slideCount, language: delivery.spec.language,
        };
        const billingConsumed = billing.consumeAfterArtifacts(input.userId, input.preflight.cost, billingMetadata);
        if (billingConsumed.ok === false) {
          audit({
            category: 'billing',
            eventName: 'billing.consume',
            decision: 'failed',
            metadata: { adapter: 'ppt_billing', pointsCost: input.preflight.cost, reason: 'consume_failed' },
            costPoints: input.preflight.cost,
          });
          await cleanup();
          return { status: 'billing_failed', httpStatus: billingConsumed.status, body: billingConsumed.body };
        }
        if (deadlineExpired()) {
          if (billingConsumed.consumed?.ok) {
            billing.refundConsumed(input.userId, input.preflight.cost, billingConsumed.consumed, billingMetadata);
          }
          throw new PptDesignRunError('PROVIDER_TIMEOUT');
        }
        audit({
          category: 'billing',
          eventName: 'billing.consume',
          decision: 'completed',
          metadata: { adapter: 'ppt_billing', pointsCost: input.preflight.cost },
          costPoints: input.preflight.cost,
        });
        stage('persisted');
        return { status: 'completed', delivery, pptxFile, previewFile, artifactId, revisionId: revision.id };
      } catch (error) {
        await cleanup();
        throw error instanceof PptDesignRunError ? error : classifyFailure(error, input.signal);
      }

      async function cleanup(): Promise<void> {
        const fileCount = Number(savedPptxName !== null) + Number(savedPreviewName !== null);
        const revision = createdRevision;
        await artifacts.cleanup({ projectId: input.projectId, metadata: input.metadata, names: [savedPptxName, savedPreviewName] });
        if (createdRevision) revisions.delete({ projectId: input.projectId, artifactId: createdRevision.artifactId, revisionId: createdRevision.revisionId });
        if (fileCount > 0 || revision) {
          audit({
            category: 'artifact',
            eventName: 'artifact.cleaned',
            decision: 'completed',
            metadata: {
              fileCount,
              artifactId: revision?.artifactId ?? null,
              revisionId: revision?.revisionId ?? null,
              reason: 'run_not_completed',
            },
          });
          audit({
            category: 'billing',
            eventName: 'billing.rollback',
            decision: 'skipped',
            metadata: {
              adapter: 'ppt_billing',
              pointsCost: input.preflight.cost,
              reason: 'billing_not_consumed',
            },
            costPoints: input.preflight.cost,
          });
        }
      }
    },
  };
}

function classifyFailure(error: unknown, signal?: AbortSignal): PptDesignRunError {
  if (error instanceof PptDesignRunError) return error;
  if (signal?.aborted && signal.reason === 'PROVIDER_TIMEOUT') return new PptDesignRunError('PROVIDER_TIMEOUT', error);
  const status = Number((error as { status?: unknown })?.status);
  if (status === 504) return new PptDesignRunError('PROVIDER_TIMEOUT', error);
  if (status === 429) return new PptDesignRunError('PROVIDER_RATE_LIMITED', error);
  return new PptDesignRunError('RENDER_FAILED', error);
}

function workflowFailureReason(error: unknown, signal?: AbortSignal): string {
  if (signal?.aborted && signal.reason === 'CANCELLED') return 'cancelled';
  if (error instanceof AiTextError) {
    if (error.status === 504 || (signal?.aborted && signal.reason === 'PROVIDER_TIMEOUT')) return 'provider_timeout';
    if (error.status === 429) return 'provider_rate_limited';
    return 'provider_failed';
  }
  if (error instanceof PptDesignRunError) {
    if (error.code === 'PROVIDER_TIMEOUT') return 'provider_timeout';
    if (error.code === 'PROVIDER_RATE_LIMITED') return 'provider_rate_limited';
    if (error.code === 'INVALID_MODEL_OUTPUT') return 'planner_output_rejected';
  }
  return 'render_failed';
}
