import type { Express, Request, Response } from 'express';

import type { AuthContext } from '../../auth-routes.js';
import { resolveChatRunClientType, type ChatRunClientType } from '../chat/chat-run-client.js';

type SendApiError = (
  res: Response,
  status: number,
  code: string,
  message: string,
  init?: Record<string, unknown>,
) => Response;

type ChatRunStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'canceled';

type ChatRunStatusResponse = {
  id: string;
  projectId: string | null;
  conversationId: string | null;
  assistantMessageId: string | null;
  agentId: string | null;
  status: ChatRunStatus;
  createdAt: number;
  updatedAt: number;
  exitCode?: number | null;
  signal?: string | null;
};

type ChatRunCreateResponse = { runId: string };
type ChatRunListResponse = { runs: ChatRunStatusResponse[] };
type ChatRunCancelResponse = { ok: true };

type ChatRunRequestBody = {
  imagePaths?: string[];
  userId?: string;
  [key: string]: unknown;
};

type ChatRun = {
  id: string;
  status: ChatRunStatus;
  userId?: string;
  clientType?: ChatRunClientType;
  [key: string]: unknown;
};

type ChatRunFilters = {
  projectId?: unknown;
  conversationId?: unknown;
  status?: unknown;
};

type ChatRunRegistry = {
  create: (meta?: ChatRunRequestBody) => ChatRun;
  start: (run: ChatRun, starter: (run: ChatRun) => Promise<unknown>) => ChatRun;
  get: (id: string) => ChatRun | null;
  list: (filters?: ChatRunFilters) => ChatRun[];
  stream: (run: ChatRun, req: Request, res: Response) => void;
  cancel: (run: ChatRun) => void;
  statusBody: (run: ChatRun) => ChatRunStatusResponse;
  isTerminal: (status: string) => boolean;
};

type DaemonAgentBilling = {
  charged?: boolean;
  userId: string;
  cost: number;
  txId: string | null;
  [key: string]: unknown;
};

export interface RegisterChatRunRoutesDeps {
  runs: ChatRunRegistry;
  getDaemonShuttingDown: () => boolean;
  getAuthContext: (req: Request) => AuthContext | null;
  sendApiError: SendApiError;
  daemonAgentAuthRequiredMessage: string;
  findActiveDaemonRunByClientRequest: (
    userId: string,
    body?: ChatRunRequestBody,
  ) => ChatRun | null;
  prepareDaemonAgentBilling: (
    res: Response,
    user: AuthContext | null,
  ) => DaemonAgentBilling | null;
  attachDaemonAgentBillingFinalizer: (
    run: ChatRun,
    billing: DaemonAgentBilling,
  ) => void;
  startChatRun: (chatBody: ChatRunRequestBody, run: ChatRun) => Promise<unknown>;
}

export function registerChatRunRoutes(
  app: Express,
  deps: RegisterChatRunRoutesDeps,
): void {
  const {
    runs,
    getDaemonShuttingDown,
    getAuthContext,
    sendApiError,
    findActiveDaemonRunByClientRequest,
    prepareDaemonAgentBilling,
    attachDaemonAgentBillingFinalizer,
    startChatRun,
  } = deps;

  app.post('/api/runs', (req, res) => {
    if (getDaemonShuttingDown()) {
      return sendApiError(res, 503, 'UPSTREAM_UNAVAILABLE', 'daemon is shutting down');
    }
    const user = getAuthContext(req);
    const chatBody = (req.body || {}) as ChatRunRequestBody;
    if (user) chatBody.userId = user.userId;
    const existingRun = user ? findActiveDaemonRunByClientRequest(user.userId, chatBody) : null;
    if (existingRun) {
      const body: ChatRunCreateResponse = { runId: existingRun.id };
      return res.status(202).json(body);
    }
    const billing = prepareDaemonAgentBilling(res, user);
    if (!billing) return;
    const run = runs.create(chatBody);
    run.userId = user!.userId;
    attachDaemonAgentBillingFinalizer(run, billing);
    // Capture which front-end carrier started the run (Electron desktop
    // shell vs. plain browser). Web sets this header explicitly; falls
    // back to a UA sniff if header is absent. Used as a telemetry tag.
    run.clientType = resolveChatRunClientType({
      declaredClient: req.get('x-od-client'),
      userAgent: req.get('user-agent'),
    });
    const body: ChatRunCreateResponse = { runId: run.id };
    res.status(202).json(body);
    runs.start(run, () => startChatRun(chatBody, run));
  });

  app.get('/api/runs', (req, res) => {
    const { projectId, conversationId, status } = req.query;
    const activeRuns = runs.list({ projectId, conversationId, status });
    const body: ChatRunListResponse = { runs: activeRuns.map(runs.statusBody) };
    res.json(body);
  });

  app.get('/api/runs/:id', (req, res) => {
    const run = runs.get(req.params.id);
    if (!run) return sendApiError(res, 404, 'NOT_FOUND', 'run not found');
    res.json(runs.statusBody(run));
  });

  app.get('/api/runs/:id/events', (req, res) => {
    const run = runs.get(req.params.id);
    if (!run) return sendApiError(res, 404, 'NOT_FOUND', 'run not found');
    runs.stream(run, req, res);
  });

  app.post('/api/runs/:id/cancel', (req, res) => {
    const run = runs.get(req.params.id);
    if (!run) return sendApiError(res, 404, 'NOT_FOUND', 'run not found');
    runs.cancel(run);
    const body: ChatRunCancelResponse = { ok: true };
    res.json(body);
  });

  app.post('/api/chat', (req, res) => {
    if (getDaemonShuttingDown()) {
      return sendApiError(res, 503, 'UPSTREAM_UNAVAILABLE', 'daemon is shutting down');
    }
    const user = getAuthContext(req);
    if (!user) {
      return sendApiError(res, 401, 'UNAUTHORIZED', 'Authentication required');
    }
    // Attach the authenticated userId for downstream project ownership checks.
    const chatBody = (req.body || {}) as ChatRunRequestBody;
    chatBody.userId = user.userId;
    const billing = prepareDaemonAgentBilling(res, user);
    if (!billing) return;
    const run = runs.create(chatBody);
    run.userId = user.userId;
    attachDaemonAgentBillingFinalizer(run, billing);
    runs.stream(run, req, res);
    res.on('close', () => {
      if (!runs.isTerminal(run.status)) runs.cancel(run);
    });
    runs.start(run, () => startChatRun(chatBody, run));
  });
}
