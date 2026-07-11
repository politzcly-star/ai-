import type { Express, Request, Response } from 'express';

import { getAuthContext } from '../../auth-routes.js';
import { getProject, type SqliteDb } from '../../db.js';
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
  const store = deps.store ?? createDesignRunStore();

  app.post('/api/projects/:id/design-runs', (req, res) => {
    const owner = requireProjectOwner(req, res, deps.db);
    if (!owner) return;
    const input = parseGenerateInput(req.body);
    if (!input) return deps.sendApiError(res, 400, 'BAD_REQUEST', 'agentId, action, and prompt are required.');

    const run = store.create({ projectId: req.params.id, userId: owner.user.userId });
    void executeRun({
      run,
      input,
      projectName: owner.project.name,
      metadata: owner.project.metadata,
      service: deps.service,
      store,
    });
    return res.status(202).json({ runId: run.id, status: 'created' });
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
    const preflight = service.preflight(run.userId);
    if (preflight.ok === false) {
      store.append(run.id, { stage: 'failed', kind: 'failed' });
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
    });
    if (result.status === 'completed') store.append(run.id, { stage: 'completed', kind: 'completed' });
    else if (result.status === 'cancelled') store.append(run.id, { stage: 'cancelled', kind: 'cancelled' });
    else store.append(run.id, { stage: 'failed', kind: 'failed' });
  } catch {
    const current = store.get(run.id);
    if (current && !isTerminal(current)) store.append(run.id, { stage: 'failed', kind: 'failed' });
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

function parseGenerateInput(value: unknown): { prompt: string } | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (Object.keys(input).length !== 3 || input.agentId !== 'ppt' || input.action !== 'generate' || typeof input.prompt !== 'string') return null;
  const prompt = input.prompt.trim();
  return prompt ? { prompt } : null;
}

function writeEvent(res: Response, event: WorkflowEvent): void {
  res.write(`event: workflow\ndata: ${JSON.stringify(event)}\n\n`);
}

function isTerminal(run: DesignRun): boolean {
  return isTerminalStage(run.status);
}

function isTerminalStage(value: string): boolean {
  return value === 'completed' || value === 'failed' || value === 'cancelled';
}
