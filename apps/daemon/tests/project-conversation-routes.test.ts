import type { Express, Request, RequestHandler, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  registerProjectConversationRoutes,
  type RegisterProjectConversationRoutesDeps,
} from '../src/ai/routes/project-conversation-routes.js';

type RecordedRoute = {
  method: 'delete' | 'get' | 'patch' | 'post' | 'put';
  path: string;
  handlers: RequestHandler[];
};

type MockResponse = Response & {
  body?: unknown;
  statusCode: number;
};

const db = {} as RegisterProjectConversationRoutesDeps['db'];

let routes: RecordedRoute[];
let deps: RegisterProjectConversationRoutesDeps;

beforeEach(() => {
  routes = [];
  deps = createDeps();

  const app = {
    delete: (routePath: string, ...handlers: RequestHandler[]) => {
      routes.push({ method: 'delete', path: routePath, handlers });
      return app;
    },
    get: (routePath: string, ...handlers: RequestHandler[]) => {
      routes.push({ method: 'get', path: routePath, handlers });
      return app;
    },
    patch: (routePath: string, ...handlers: RequestHandler[]) => {
      routes.push({ method: 'patch', path: routePath, handlers });
      return app;
    },
    post: (routePath: string, ...handlers: RequestHandler[]) => {
      routes.push({ method: 'post', path: routePath, handlers });
      return app;
    },
    put: (routePath: string, ...handlers: RequestHandler[]) => {
      routes.push({ method: 'put', path: routePath, handlers });
      return app;
    },
  } as unknown as Express;

  registerProjectConversationRoutes(app, deps);
});

describe('project conversation routes', () => {
  it('returns 401 when unauthenticated', async () => {
    deps.getAuthContext = vi.fn(() => null);
    registerFreshRoutes();

    const res = createResponse();
    await callRoute('get', '/api/projects/:id/conversations', {
      params: { id: 'project-1' },
    }, res);

    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({
      error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
    });
  });

  it('returns 404 when the project is missing', async () => {
    deps.getProject = vi.fn(() => null);
    registerFreshRoutes();

    const res = createResponse();
    await callRoute('get', '/api/projects/:id/conversations', {
      params: { id: 'missing-project' },
    }, res);

    expect(res.statusCode).toBe(404);
    expect(res.body).toEqual({ error: 'project not found' });
  });

  it('returns 404 when the conversation belongs to a different project', async () => {
    deps.getConversation = vi.fn(() => ({
      id: 'conversation-1',
      projectId: 'other-project',
    }));
    registerFreshRoutes();

    const res = createResponse();
    await callRoute('get', '/api/projects/:id/conversations/:cid/messages', {
      params: { id: 'project-1', cid: 'conversation-1' },
    }, res);

    expect(res.statusCode).toBe(404);
    expect(res.body).toEqual({ error: 'conversation not found' });
  });

  it('returns 400 when the message id does not match the route', async () => {
    const res = createResponse();
    await callRoute('put', '/api/projects/:id/conversations/:cid/messages/:mid', {
      params: { id: 'project-1', cid: 'conversation-1', mid: 'message-route' },
      body: { id: 'message-body', role: 'assistant', content: 'done' },
    }, res);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: 'id mismatch' });
    expect(deps.upsertMessage).not.toHaveBeenCalled();
  });

  it('saves a message, bumps the project, reports completion, then responds', async () => {
    const order: string[] = [];
    const savedMessage = {
      id: 'message-1',
      role: 'assistant',
      content: 'done',
      runId: 'run-1',
      runStatus: 'succeeded',
    };
    deps.upsertMessage = vi.fn(() => {
      order.push('upsertMessage');
      return savedMessage;
    });
    deps.updateProject = vi.fn(() => {
      order.push('updateProject');
      return { id: 'project-1' };
    });
    deps.reportProjectMessageRunCompletion = vi.fn(() => {
      order.push('reporter');
      return true;
    });
    registerFreshRoutes();

    const res = createResponse(() => order.push('response'));
    const body = {
      role: 'assistant',
      content: 'done',
      runId: 'run-1',
      runStatus: 'succeeded',
      telemetryFinalized: true,
    };
    await callRoute('put', '/api/projects/:id/conversations/:cid/messages/:mid', {
      params: { id: 'project-1', cid: 'conversation-1', mid: 'message-1' },
      body,
    }, res);

    expect(res.statusCode).toBe(200);
    expect(deps.upsertMessage).toHaveBeenCalledWith(db, 'conversation-1', {
      ...body,
      id: 'message-1',
    });
    expect(deps.updateProject).toHaveBeenCalledWith(db, 'project-1', 'user-1', {});
    expect(deps.reportProjectMessageRunCompletion).toHaveBeenCalledWith({
      savedMessage,
      requestBody: body,
    });
    expect(order).toEqual(['upsertMessage', 'updateProject', 'reporter', 'response']);
    expect(res.body).toEqual({ message: savedMessage });
  });

  it('creates, updates, and deletes preview comments', async () => {
    const created = { id: 'comment-1', status: 'open' };
    const updated = { id: 'comment-1', status: 'resolved' };
    deps.upsertPreviewComment = vi.fn(() => created);
    deps.updatePreviewCommentStatus = vi.fn(() => updated);
    deps.deletePreviewComment = vi.fn(() => true);
    registerFreshRoutes();

    const createRes = createResponse();
    await callRoute('post', '/api/projects/:id/conversations/:cid/comments', {
      params: { id: 'project-1', cid: 'conversation-1' },
      body: { note: 'Fix it' },
    }, createRes);

    const updateRes = createResponse();
    await callRoute('patch', '/api/projects/:id/conversations/:cid/comments/:commentId', {
      params: { id: 'project-1', cid: 'conversation-1', commentId: 'comment-1' },
      body: { status: 'resolved' },
    }, updateRes);

    const deleteRes = createResponse();
    await callRoute('delete', '/api/projects/:id/conversations/:cid/comments/:commentId', {
      params: { id: 'project-1', cid: 'conversation-1', commentId: 'comment-1' },
    }, deleteRes);

    expect(createRes.body).toEqual({ comment: created });
    expect(updateRes.body).toEqual({ comment: updated });
    expect(deleteRes.body).toEqual({ ok: true });
    expect(deps.upsertPreviewComment).toHaveBeenCalledWith(
      db,
      'project-1',
      'conversation-1',
      { note: 'Fix it' },
    );
    expect(deps.updatePreviewCommentStatus).toHaveBeenCalledWith(
      db,
      'project-1',
      'conversation-1',
      'comment-1',
      'resolved',
    );
    expect(deps.deletePreviewComment).toHaveBeenCalledWith(
      db,
      'project-1',
      'conversation-1',
      'comment-1',
    );
    expect(deps.updateProject).toHaveBeenCalledTimes(3);
  });
});

function registerFreshRoutes(): void {
  routes = [];
  const app = {
    delete: (routePath: string, ...handlers: RequestHandler[]) => {
      routes.push({ method: 'delete', path: routePath, handlers });
      return app;
    },
    get: (routePath: string, ...handlers: RequestHandler[]) => {
      routes.push({ method: 'get', path: routePath, handlers });
      return app;
    },
    patch: (routePath: string, ...handlers: RequestHandler[]) => {
      routes.push({ method: 'patch', path: routePath, handlers });
      return app;
    },
    post: (routePath: string, ...handlers: RequestHandler[]) => {
      routes.push({ method: 'post', path: routePath, handlers });
      return app;
    },
    put: (routePath: string, ...handlers: RequestHandler[]) => {
      routes.push({ method: 'put', path: routePath, handlers });
      return app;
    },
  } as unknown as Express;
  registerProjectConversationRoutes(app, deps);
}

function createDeps(): RegisterProjectConversationRoutesDeps {
  return {
    db,
    getAuthContext: vi.fn(() => ({ userId: 'user-1', email: 'user@example.com' })),
    getProject: vi.fn(() => ({ id: 'project-1' })),
    listConversations: vi.fn(() => []),
    insertConversation: vi.fn((_db, conversation) => conversation),
    getConversation: vi.fn(() => ({ id: 'conversation-1', projectId: 'project-1' })),
    updateConversation: vi.fn((_db, conversationId, patch) => ({ id: conversationId, ...patch })),
    deleteConversation: vi.fn(),
    listMessages: vi.fn(() => []),
    upsertMessage: vi.fn((_db, _conversationId, message) => message),
    listPreviewComments: vi.fn(() => []),
    upsertPreviewComment: vi.fn(() => ({ id: 'comment-1' })),
    updatePreviewCommentStatus: vi.fn(() => ({ id: 'comment-1' })),
    deletePreviewComment: vi.fn(() => true),
    updateProject: vi.fn(() => ({ id: 'project-1' })),
    reportProjectMessageRunCompletion: vi.fn(() => false),
    randomId: vi.fn(() => 'conversation-new'),
  };
}

function routeFor(
  method: RecordedRoute['method'],
  routePath: string,
): RecordedRoute {
  const route = routes.find((candidate) => (
    candidate.method === method && candidate.path === routePath
  ));
  if (!route) throw new Error(`missing route ${method.toUpperCase()} ${routePath}`);
  return route;
}

async function callRoute(
  method: RecordedRoute['method'],
  routePath: string,
  req: Partial<Request>,
  res: MockResponse,
): Promise<void> {
  const route = routeFor(method, routePath);
  const handler = route.handlers[route.handlers.length - 1];
  await Promise.resolve(handler(req as Request, res, (() => {}) as never));
}

function createResponse(onJson?: () => void): MockResponse {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status: vi.fn((code: number) => {
      res.statusCode = code;
      return res;
    }),
    json: vi.fn((body: unknown) => {
      onJson?.();
      res.body = body;
      return res;
    }),
  };
  return res as unknown as MockResponse;
}
