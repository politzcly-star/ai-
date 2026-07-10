import type { Express, Request } from 'express';
import { randomUUID } from 'node:crypto';
import { getAuthContext } from '../../auth-routes.js';
import { getProject, type SqliteDb } from '../../db.js';
import { listMediaTasksByProject } from '../../media-tasks.js';
import { createMediaBillingPort } from '../billing/media-billing.js';
import {
  appendTaskProgress,
  createMediaTask,
  getLiveMediaTask,
  MEDIA_TERMINAL_STATUSES,
  mediaTaskSnapshot,
  notifyTaskWaiters,
  persistMediaTask,
} from '../tasks/media-task-runtime.js';
import {
  triggerRenderCompleteNotification,
  triggerRenderFailedNotification,
} from '../tasks/media-notifications.js';
import { createMediaWorkflowRunner } from '../workflows/media-workflow.js';

type LocalSameOriginGuard = (req: Request, resolvedPort: number) => boolean;

export interface RegisterMediaGenerationRoutesDeps {
  db: SqliteDb;
  projectRoot: string;
  projectsRoot: string;
  getResolvedPort: () => number;
  isLocalSameOrigin: LocalSameOriginGuard;
}

export function registerMediaGenerationRoutes(
  app: Express,
  deps: RegisterMediaGenerationRoutesDeps,
): void {
  const {
    db,
    projectRoot: PROJECT_ROOT,
    projectsRoot: PROJECTS_DIR,
    getResolvedPort,
    isLocalSameOrigin,
  } = deps;
  const mediaWorkflow = createMediaWorkflowRunner();
  const mediaBilling = createMediaBillingPort({ db });

  app.post('/api/projects/:id/media/generate', async (req, res) => {
    if (!isLocalSameOrigin(req, getResolvedPort())) {
      return res.status(403).json({
        error:
          'cross-origin request rejected: media generation is restricted to the local UI / CLI',
      });
    }

    try {
      const user = getAuthContext(req);
      if (!user) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      }
      const projectId = req.params.id;
      const project = getProject(db, projectId, user.userId);
      if (!project) return res.status(404).json({ error: 'project not found' });

      const billing = mediaBilling.preflightAndConsume(user.userId);
      if (billing.ok === false) return res.status(billing.status).json(billing.body);

      const taskId = randomUUID();
      const task = createMediaTask(db, taskId, projectId, {
        surface: req.body?.surface,
        model: req.body?.model,
      });
      console.error(
        `[task ${taskId.slice(0, 8)}] queued model=${req.body?.model} ` +
          `surface=${req.body?.surface} ` +
          `image=${req.body?.image ? 'yes' : 'no'} ` +
          `compositionDir=${req.body?.compositionDir ? 'yes' : 'no'}`,
      );

      task.status = 'running';
      persistMediaTask(db, task);
      mediaWorkflow.run({
        projectRoot: PROJECT_ROOT,
        projectsRoot: PROJECTS_DIR,
        projectId,
        surface: req.body?.surface,
        model: req.body?.model,
        prompt: req.body?.prompt,
        output: req.body?.output,
        aspect: req.body?.aspect,
        length:
          typeof req.body?.length === 'number' ? req.body.length : undefined,
        duration:
          typeof req.body?.duration === 'number'
            ? req.body.duration
            : undefined,
        voice: req.body?.voice,
        audioKind: req.body?.audioKind,
        language: typeof req.body?.language === 'string' ? req.body.language : undefined,
        compositionDir: req.body?.compositionDir,
        image: req.body?.image,
        onProgress: (line) => appendTaskProgress(db, task, line),
      }, { runId: taskId })
        .then((meta) => {
          task.status = 'done';
          task.file = meta;
          task.endedAt = Date.now();
          persistMediaTask(db, task);
          notifyTaskWaiters(db, task);
          // Trigger render complete notification
          triggerRenderCompleteNotification(db, user.userId, project.name, taskId);
          mediaBilling.notifyLowPointsIfNeeded(user.userId);
          console.error(
            `[task ${taskId.slice(0, 8)}] done size=${meta?.size} mime=${meta?.mime} ` +
              `elapsed=${Math.round((task.endedAt - task.startedAt) / 1000)}s`,
          );
        })
        .catch((err) => {
          mediaBilling.refundOnFailure(user.userId, billing.cost, billing.consumed);
          const taskError = {
            message: String(err && err.message ? err.message : err),
            status: typeof err?.status === 'number' ? err.status : 400,
            code: err?.code,
          };
          task.status = 'failed';
          task.error = taskError;
          task.endedAt = Date.now();
          persistMediaTask(db, task);
          notifyTaskWaiters(db, task);
          // Trigger render failed notification
          triggerRenderFailedNotification(db, user.userId, project.name, taskError.message);
          console.error(
            `[task ${taskId.slice(0, 8)}] failed status=${taskError.status} ` +
              `message=${(taskError.message || '').slice(0, 240)}`,
          );
        });

      res.status(202).json({
        taskId,
        status: task.status,
        startedAt: task.startedAt,
      });
    } catch (err) {
      const status = typeof err?.status === 'number' ? err.status : 400;
      const code = err?.code;
      const body: { error: string; code?: unknown } = { error: String(err && err.message ? err.message : err) };
      if (code) body.code = code;
      res.status(status).json(body);
    }
  });

  app.post('/api/media/tasks/:id/wait', async (req, res) => {
    if (!isLocalSameOrigin(req, getResolvedPort())) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    const taskId = req.params.id;
    const task = getLiveMediaTask(db, taskId);
    if (!task) return res.status(404).json({ error: 'task not found' });

    const since = Number.isFinite(req.body?.since) ? Number(req.body.since) : 0;
    const requestedTimeout = Number.isFinite(req.body?.timeoutMs)
      ? Number(req.body.timeoutMs)
      : 25_000;
    const timeoutMs = Math.min(Math.max(requestedTimeout, 0), 25_000);

    const respond = () => {
      if (res.writableEnded) return;
      res.json(mediaTaskSnapshot(task, since));
    };

    if (
      MEDIA_TERMINAL_STATUSES.has(task.status) ||
      task.progress.length > since
    ) {
      return respond();
    }

    let resolved = false;
    const wake = () => {
      if (resolved) return;
      resolved = true;
      task.waiters.delete(wake);
      clearTimeout(timer);
      respond();
    };
    task.waiters.add(wake);
    const timer = setTimeout(wake, timeoutMs);
    res.on('close', wake);
  });

  app.get('/api/projects/:id/media/tasks', (req, res) => {
    if (!isLocalSameOrigin(req, getResolvedPort())) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    if (!getProject(db, req.params.id, user.userId)) {
      return res.status(404).json({ error: 'project not found' });
    }
    const projectId = req.params.id;
    const includeDone =
      req.query.includeDone === '1' || req.query.includeDone === 'true';
    const tasks = listMediaTasksByProject(db, projectId, {
      includeTerminal: includeDone,
    }).map((t) => ({
      taskId: t.id,
      status: t.status,
      startedAt: t.startedAt,
      endedAt: t.endedAt,
      elapsed: Math.round(((t.endedAt ?? Date.now()) - t.startedAt) / 1000),
      surface: t.surface,
      model: t.model,
      progress: t.progress.slice(-3),
      progressCount: t.progress.length,
      ...(t.status === 'done' ? { file: t.file } : {}),
      ...(t.status === 'failed' || t.status === 'interrupted' ? { error: t.error } : {}),
    }));
    tasks.sort((a, b) => b.startedAt - a.startedAt);
    res.json({ tasks });
  });
}
