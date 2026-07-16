import type { Express, Request, Response } from 'express';

import { getAuthContext } from '../../auth-routes.js';
import { getProject, type SqliteDb } from '../../db.js';
import { createDisabledLangfuseAuditSink, createStructuredJsonAuditSink } from '../shared/audit/audit-event.js';
import { PptDesignRunError, type PptDesignRunService } from '../services/ppt-design-run-service.js';
import { resolveCustomerVisualSystemId } from '../ppt/visual-system.js';
import type { CustomerVisualSystemId } from '../ppt/types.js';
import {
  createDesignRunStore,
  type DesignRun,
  type DesignRunStore,
  type InputRejectionReason,
  type WorkflowEvent,
} from '../tasks/design-run-store.js';

type SendApiError = (res: Response, status: number, code: string, message: string, init?: Record<string, unknown>) => Response;

export interface RegisterDesignRunRouteDeps {
  db: SqliteDb;
  sendApiError: SendApiError;
  store?: DesignRunStore;
  service: PptDesignRunService;
}

export const PPT_DESIGN_RUN_TOTAL_DEADLINE_MS = 720_000;
const DESIGN_RUN_HEARTBEAT_MS = 15_000;

export function registerDesignRunRoute(app: Express, deps: RegisterDesignRunRouteDeps): void {
  const store = deps.store ?? createDesignRunStore(deps.db, undefined, {
    auditSinks: [createStructuredJsonAuditSink(), createDisabledLangfuseAuditSink()],
  });
  const activeControllers = new Map<string, AbortController>();
  store.reconcile();

  app.post('/api/projects/:id/design-runs', (req, res) => {
    const owner = requireProjectOwner(req, res, deps.db);
    if (!owner) return;
    const requestedTraceId = parseTraceId(req.get('x-trace-id'));
    const parsed = parseGenerateInput(req.body);
    if (parsed.ok === false) {
      const rejected = store.createRejectedInput({
        projectId: req.params.id,
        userId: owner.user.userId,
        ...(parsed.ticketId ? { ticketId: parsed.ticketId } : {}),
        ...(requestedTraceId ? { traceId: requestedTraceId } : {}),
        reason: parsed.reason,
        promptChars: parsed.promptChars,
        promptBytes: parsed.promptBytes,
      });
      res.setHeader('X-Trace-Id', rejected.run.traceId);
      return res.status(400).json({
        error: { code: 'BAD_REQUEST', message: 'Unsupported Design Run input.' },
        runId: rejected.run.id,
        ticketId: rejected.run.ticketId,
        traceId: rejected.run.traceId,
      });
    }
    const input = parsed.input;
    const created = store.create({
      projectId: req.params.id,
      userId: owner.user.userId,
      agentId: 'ppt',
      action: 'generate',
      ticketId: input.ticketId,
      ...(requestedTraceId ? { traceId: requestedTraceId } : {}),
    });
    res.setHeader('X-Trace-Id', created.run.traceId);
    if (created.rejection) {
      return res.status(409).json({
        error: { code: 'DESIGN_RUN_CONFLICT', message: 'Another PPT design run is active.' },
        runId: created.run.id,
        ticketId: created.run.ticketId,
        traceId: created.run.traceId,
      });
    }
    if (created.created) {
      const controller = new AbortController();
      activeControllers.set(created.run.id, controller);
      store.appendAudit(created.run.id, {
        category: 'boundary',
        eventName: 'boundary.input.accepted',
        decision: 'accepted',
        metadata: {
          promptChars: input.prompt.length,
          promptBytes: Buffer.byteLength(input.prompt, 'utf8'),
          visualSystemId: input.visualSystemId,
        },
      });
      store.appendAudit(created.run.id, {
        category: 'sop',
        eventName: 'sop.ppt_generate',
        decision: 'accepted',
        metadata: { sopVersion: 'ppt_generate_v1' },
      });
      void executeRun({
        run: created.run,
        input,
        projectName: owner.project.name,
        metadata: owner.project.metadata,
        service: deps.service,
        store,
        controller,
      }).finally(() => activeControllers.delete(created.run.id));
    }
    return res.status(202).json(serializeRun(created.run));
  });

  app.get('/api/design-runs/:runId', (req, res) => {
    const run = requireRunOwner(req, res, store);
    if (!run) return;
    return res.json(serializeRun(run));
  });

  app.get('/api/projects/:id/design-runs', (req, res) => {
    const owner = requireProjectOwner(req, res, deps.db);
    if (!owner) return;
    const ticketId = typeof req.query.ticketId === 'string' ? req.query.ticketId.trim() : '';
    if (!ticketId) return deps.sendApiError(res, 400, 'BAD_REQUEST', 'ticketId is required.');
    const run = store.getByTicket({ projectId: owner.project.id, ticketId });
    if (!run || run.userId !== owner.user.userId) {
      return res.status(404).json({ error: 'design run not found' });
    }
    return res.json(serializeRun(run));
  });

  app.get('/api/design-runs/:runId/events', (req, res) => {
    const run = requireRunOwner(req, res, store);
    if (!run) return;
    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    writeHeartbeat(res);
    for (const event of run.events) writeEvent(res, event);
    if (isTerminal(run)) return res.end();

    const heartbeat = setInterval(() => writeHeartbeat(res), DESIGN_RUN_HEARTBEAT_MS);

    const unsubscribe = store.subscribe(run.id, (event) => {
      writeEvent(res, event);
      if (isTerminalStage(event.stage)) {
        clearInterval(heartbeat);
        unsubscribe?.();
        res.end();
      }
    });
    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe?.();
    });
  });

  app.post('/api/design-runs/:runId/cancel', (req, res) => {
    const run = requireRunOwner(req, res, store);
    if (!run) return;
    const updated = store.requestCancel(run.id);
    activeControllers.get(run.id)?.abort('CANCELLED');
    return res.json(serializeRun(updated ?? run));
  });
}

function serializeRun(run: DesignRun) {
  return {
    runId: run.id,
    status: run.status,
    ticketId: run.ticketId,
    traceId: run.traceId,
    ...(run.output ? { output: run.output } : {}),
    ...(run.failureCode || run.status === 'cancelled' || run.status === 'failed'
      ? { error: { code: run.failureCode ?? (run.status === 'cancelled' ? 'CANCELLED' : 'RENDER_FAILED') } }
      : {}),
  };
}

async function executeRun(input: {
  run: DesignRun;
  input: { prompt: string; visualSystemId: CustomerVisualSystemId };
  projectName?: string | null;
  metadata: Parameters<PptDesignRunService['generate']>[0]['metadata'];
  service: PptDesignRunService;
  store: DesignRunStore;
  controller: AbortController;
}): Promise<void> {
  const { run, service, store, controller } = input;
  const deadlineAt = Date.now() + PPT_DESIGN_RUN_TOTAL_DEADLINE_MS;
  const deadline = setTimeout(() => controller.abort('PROVIDER_TIMEOUT'), PPT_DESIGN_RUN_TOTAL_DEADLINE_MS);
  try {
    store.append(run.id, { stage: 'created', kind: 'started' });
    store.appendAudit(run.id, {
      category: 'lifecycle',
      eventName: 'lifecycle.started',
      decision: 'started',
      metadata: { agentId: 'ppt', action: 'generate' },
    });
    const preflight = service.preflight(run.userId);
    if (preflight.ok === false) {
      store.append(run.id, { stage: 'failed', kind: 'failed' });
      store.appendAudit(run.id, {
        category: 'lifecycle',
        eventName: 'lifecycle.failed',
        decision: 'failed',
        metadata: { reason: 'RENDER_FAILED' },
      });
      return;
    }
    const result = await service.generate({
      projectId: run.projectId,
      userId: run.userId,
      projectName: input.projectName,
      metadata: input.metadata,
      prompt: input.input.prompt,
      visualSystemId: input.input.visualSystemId,
      preflight,
      isCancelled: () => store.get(run.id)?.cancelRequested === true,
      beginPersistence: () => store.beginPersistence(run.id),
      onStage: (stage) => store.append(run.id, { stage, kind: 'completed' }),
      audit: (event) => store.appendAudit(run.id, event),
      signal: controller.signal,
      deadlineAt,
    });
    if (result.status === 'completed') {
      store.append(run.id, { stage: 'completed', kind: 'completed' });
      store.appendAudit(run.id, { category: 'lifecycle', eventName: 'lifecycle.completed', decision: 'completed' });
    } else if (result.status === 'cancelled') {
      store.append(run.id, { stage: 'cancelled', kind: 'cancelled' });
      store.appendAudit(run.id, {
        category: 'lifecycle', eventName: 'lifecycle.cancelled', decision: 'cancelled', metadata: { reason: 'CANCELLED' },
      });
    } else {
      store.append(run.id, { stage: 'failed', kind: 'failed' });
      store.appendAudit(run.id, {
        category: 'lifecycle',
        eventName: 'lifecycle.failed',
        decision: 'failed',
        metadata: { reason: 'RENDER_FAILED' },
      });
    }
  } catch (error) {
    // A daemon shutdown can close SQLite while an in-flight provider promise
    // settles. There is no safe recovery write after that boundary.
    try {
      const current = store.get(run.id);
      if (current && !isTerminal(current)) {
        store.append(run.id, { stage: 'failed', kind: 'failed' });
        store.appendAudit(run.id, {
          category: 'lifecycle',
          eventName: 'lifecycle.failed',
          decision: 'failed',
          metadata: { reason: error instanceof PptDesignRunError ? error.code : 'RENDER_FAILED' },
        });
      }
    } catch {
      // Store teardown is intentionally a no-op; boot reconciliation records
      // any incomplete persisted run on the next daemon start.
    }
  } finally {
    clearTimeout(deadline);
  }
}

function requireProjectOwner(req: Request, res: Response, db: SqliteDb) {
  const user = getAuthContext(req);
  if (!user) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return null;
  }
  const project = getProject(db, req.params.id, user.userId);
  if (!project) {
    res.status(404).json({ error: 'project not found' });
    return null;
  }
  return { user, project };
}

function requireRunOwner(req: Request, res: Response, store: DesignRunStore): DesignRun | null {
  const user = getAuthContext(req);
  if (!user) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return null;
  }
  const run = store.get(req.params.runId);
  if (!run || run.userId !== user.userId) {
    res.status(404).json({ error: 'design run not found' });
    return null;
  }
  return run;
}

type GenerateInputParseResult =
  | { ok: true; input: { prompt: string; ticketId?: string; visualSystemId: CustomerVisualSystemId } }
  | {
      ok: false;
      reason: InputRejectionReason;
      promptChars: number;
      promptBytes: number;
      ticketId?: string;
    };

function parseGenerateInput(value: unknown): GenerateInputParseResult {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, reason: 'unsupported_input', promptChars: 0, promptBytes: 0 };
  }
  const input = value as Record<string, unknown>;
  const keys = Object.keys(input);
  const ticketId = typeof input.ticketId === 'string' && input.ticketId.trim() ? input.ticketId.trim() : undefined;
  const prompt = typeof input.prompt === 'string' ? input.prompt.trim() : '';
  const promptChars = prompt.length;
  const promptBytes = Buffer.byteLength(prompt, 'utf8');
  const reject = (reason: InputRejectionReason): GenerateInputParseResult => ({
    ok: false, reason, promptChars, promptBytes, ...(ticketId ? { ticketId } : {}),
  });
  if (keys.includes('attachments')) return reject('attachments_not_supported');
  if (
    (keys.length < 3 || keys.length > 5)
    || input.agentId !== 'ppt'
    || input.action !== 'generate'
    || typeof input.prompt !== 'string'
    || keys.some((key) => key !== 'agentId' && key !== 'action' && key !== 'prompt' && key !== 'ticketId' && key !== 'visualSystemId')
    || (input.ticketId !== undefined && ticketId === undefined)
  ) return reject('unsupported_input');
  if (!prompt) return reject('empty_prompt');
  if (promptChars > 20_000) return reject('prompt_chars_exceeded');
  if (promptBytes > 64 * 1024) return reject('prompt_bytes_exceeded');
  let visualSystemId: CustomerVisualSystemId;
  try { visualSystemId = resolveCustomerVisualSystemId(input.visualSystemId); } catch { return reject('unsupported_input'); }
  return { ok: true, input: { prompt, visualSystemId, ...(ticketId ? { ticketId } : {}) } };
}

function parseTraceId(value: string | undefined): string | null {
  if (!value) return null;
  const traceId = value.trim();
  return /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(traceId) ? traceId : null;
}

function writeEvent(res: Response, event: WorkflowEvent): void {
  res.write(`event: workflow\ndata: ${JSON.stringify(event)}\n\n`);
}

function writeHeartbeat(res: Response): void {
  res.write(`: heartbeat ${new Date().toISOString()}\n\n`);
}

function isTerminal(run: DesignRun): boolean {
  return isTerminalStage(run.status);
}

function isTerminalStage(value: string): boolean {
  return value === 'completed' || value === 'failed' || value === 'cancelled' || value === 'interrupted';
}
