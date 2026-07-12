import type { Express, Request, Response } from 'express';

import { getAuthContext } from '../../auth-routes.js';
import { getProject, type SqliteDb } from '../../db.js';
import { createDisabledLangfuseAuditSink, createStructuredJsonAuditSink } from '../shared/audit/audit-event.js';
import type { PptDesignRunService } from '../services/ppt-design-run-service.js';
import { createDesignRunStore, type DesignRun, type DesignRunStore, type WorkflowEvent } from '../tasks/design-run-store.js';

type SendApiError = (res: Response, status: number, code: string, message: string, init?: Record<string, unknown>) => Response;

export interface RegisterDesignRunRouteDeps {
  db: SqliteDb;
  sendApiError: SendApiError;
  store?: DesignRunStore;
  service: PptDesignRunService;
}

export function registerDesignRunRoute(app: Express, deps: RegisterDesignRunRouteDeps): void {
  const store = deps.store ?? createDesignRunStore(deps.db, undefined, {
    auditSinks: [createStructuredJsonAuditSink(), createDisabledLangfuseAuditSink()],
  });
  store.reconcile();
  store.cleanupTerminal();

  app.post('/api/projects/:id/design-runs', (req, res) => {
    const owner = requireProjectOwner(req, res, deps.db);
    if (!owner) return;
    const input = parseGenerateInput(req.body);
    if (!input) return deps.sendApiError(res, 400, 'BAD_REQUEST', 'agentId, action, and prompt are required.');

    const requestedTraceId = parseTraceId(req.get('x-trace-id'));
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
      store.appendAudit(created.run.id, {
        category: 'boundary',
        eventName: 'boundary.input.accepted',
        decision: 'accepted',
        metadata: {
          promptChars: input.prompt.length,
          promptBytes: Buffer.byteLength(input.prompt, 'utf8'),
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
      });
    }
    return res.status(202).json({ runId: created.run.id, status: created.run.status, ticketId: created.run.ticketId, traceId: created.run.traceId });
  });

  app.get('/api/design-runs/:runId', (req, res) => {
    const run = requireRunOwner(req, res, store);
    if (!run) return;
    return res.json({ runId: run.id, status: run.status, ticketId: run.ticketId, traceId: run.traceId });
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
    return res.json({ runId: run.id, status: run.status, ticketId: run.ticketId, traceId: run.traceId });
  });

  app.get('/api/design-runs/:runId/events', (req, res) => {
    const run = requireRunOwner(req, res, store);
    if (!run) return;
    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    for (const event of run.events) writeEvent(res, event);
    if (isTerminal(run)) return res.end();

    const unsubscribe = store.subscribe(run.id, (event) => {
      writeEvent(res, event);
      if (isTerminalStage(event.stage)) {
        unsubscribe?.();
        res.end();
      }
    });
    req.on('close', () => unsubscribe?.());
  });

  app.post('/api/design-runs/:runId/cancel', (req, res) => {
    const run = requireRunOwner(req, res, store);
    if (!run) return;
    const updated = store.requestCancel(run.id);
    return res.json({ runId: run.id, status: updated?.status ?? run.status });
  });
}

async function executeRun(input: {
  run: DesignRun;
  input: { prompt: string };
  projectName?: string | null;
  metadata: Parameters<PptDesignRunService['generate']>[0]['metadata'];
  service: PptDesignRunService;
  store: DesignRunStore;
}): Promise<void> {
  const { run, service, store } = input;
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
        metadata: { reason: 'preflight_rejected' },
      });
      return;
    }
    const result = await service.generate({
      projectId: run.projectId,
      userId: run.userId,
      projectName: input.projectName,
      metadata: input.metadata,
      prompt: input.input.prompt,
      preflight,
      isCancelled: () => store.get(run.id)?.cancelRequested === true,
      beginPersistence: () => store.beginPersistence(run.id),
      onStage: (stage) => store.append(run.id, { stage, kind: 'completed' }),
      audit: (event) => store.appendAudit(run.id, event),
    });
    if (result.status === 'completed') {
      store.append(run.id, { stage: 'completed', kind: 'completed' });
      store.appendAudit(run.id, { category: 'lifecycle', eventName: 'lifecycle.completed', decision: 'completed' });
    } else if (result.status === 'cancelled') {
      store.append(run.id, { stage: 'cancelled', kind: 'cancelled' });
      store.appendAudit(run.id, { category: 'lifecycle', eventName: 'lifecycle.cancelled', decision: 'cancelled' });
    } else {
      store.append(run.id, { stage: 'failed', kind: 'failed' });
      store.appendAudit(run.id, {
        category: 'lifecycle',
        eventName: 'lifecycle.failed',
        decision: 'failed',
        metadata: { reason: 'billing_failed' },
      });
    }
  } catch {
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
          metadata: { reason: 'execution_failed' },
        });
      }
    } catch {
      // Store teardown is intentionally a no-op; boot reconciliation records
      // any incomplete persisted run on the next daemon start.
    }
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

function parseGenerateInput(value: unknown): { prompt: string; ticketId?: string } | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const keys = Object.keys(input);
  if ((keys.length !== 3 && keys.length !== 4) || input.agentId !== 'ppt' || input.action !== 'generate' || typeof input.prompt !== 'string') return null;
  if (keys.some((key) => key !== 'agentId' && key !== 'action' && key !== 'prompt' && key !== 'ticketId')) return null;
  if (input.ticketId !== undefined && (typeof input.ticketId !== 'string' || !input.ticketId.trim())) return null;
  const prompt = input.prompt.trim();
  if (!prompt || prompt.length > 20_000 || Buffer.byteLength(prompt, 'utf8') > 64 * 1024) return null;
  return { prompt, ...(typeof input.ticketId === 'string' ? { ticketId: input.ticketId.trim() } : {}) };
}

function parseTraceId(value: string | undefined): string | null {
  if (!value) return null;
  const traceId = value.trim();
  return /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(traceId) ? traceId : null;
}

function writeEvent(res: Response, event: WorkflowEvent): void {
  res.write(`event: workflow\ndata: ${JSON.stringify(event)}\n\n`);
}

function isTerminal(run: DesignRun): boolean {
  return isTerminalStage(run.status);
}

function isTerminalStage(value: string): boolean {
  return value === 'completed' || value === 'failed' || value === 'cancelled' || value === 'interrupted';
}
