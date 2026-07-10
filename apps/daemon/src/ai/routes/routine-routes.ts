import type { Express, Request } from 'express';
import { randomUUID } from 'node:crypto';

import { getAuthContext } from '../../auth-routes.js';
import {
  deleteRoutine as dbDeleteRoutine,
  getLatestRoutineRun,
  getProject,
  getRoutine,
  insertRoutine,
  listRoutineRuns,
  listRoutines,
  updateRoutine,
  type SqliteDb,
} from '../../db.js';
import {
  validateSchedule as validateRoutineSchedule,
  validateTarget as validateRoutineTarget,
  type Routine,
  type RoutineSchedule,
  type RoutineService,
} from '../../routines.js';

type LocalSameOriginGuard = (req: Request, resolvedPort: number) => boolean;
type RoutineScheduler = Pick<
  RoutineService,
  'nextRunAt' | 'rescheduleOne' | 'runNow' | 'unschedule'
>;
type RoutineContract = Routine & { userId: string; lastRun: unknown };

export interface RegisterRoutineRoutesDeps {
  db: SqliteDb;
  routineService: RoutineScheduler | null;
  getResolvedPort: () => number;
  isLocalSameOrigin: LocalSameOriginGuard;
}

// Map a DB row to the Routine contract shape. Schedule lives in
// schedule_json (the canonical form); when missing (rows written before
// that column existed) we fall back to the legacy daily-only kind/value
// pair with UTC as a safe default timezone.
export function routineDbRowToContract(
  row: Record<string, any>,
  latestRun: Record<string, any> | null,
): RoutineContract {
  let schedule: RoutineSchedule | null = null;
  if (row.scheduleJson) {
    try {
      schedule = JSON.parse(row.scheduleJson);
    } catch {
      schedule = null;
    }
  }
  if (!schedule) {
    // Legacy fallback: daily HH:MM in UTC.
    schedule = {
      kind: row.scheduleKind || 'daily',
      time: row.scheduleValue || '09:00',
      timezone: 'UTC',
    };
  }
  const target = row.projectMode === 'reuse' && row.projectId
    ? { mode: 'reuse' as const, projectId: row.projectId }
    : { mode: 'create_each_run' as const };
  let lastRun = null;
  if (latestRun) {
    lastRun = {
      runId: latestRun.id,
      status: latestRun.status,
      trigger: latestRun.trigger,
      startedAt: latestRun.startedAt,
      ...(latestRun.completedAt == null ? {} : { completedAt: latestRun.completedAt }),
      projectId: latestRun.projectId,
      conversationId: latestRun.conversationId,
      agentRunId: latestRun.agentRunId,
      ...(latestRun.summary ? { summary: latestRun.summary } : {}),
    };
  }
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    prompt: row.prompt,
    schedule,
    target,
    skillId: row.skillId ?? null,
    agentId: row.agentId ?? null,
    enabled: row.enabled === true || row.enabled === 1,
    nextRunAt: null,
    lastRun,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// Serialize a schedule into the kind/value/json triple stored in SQLite.
// schedule_value carries a kind-specific stringified scalar (minute for
// hourly, "HH:MM" for time-of-day kinds) so existing simple queries keep
// working; schedule_json is the authoritative form.
export function scheduleToDbCols(schedule: RoutineSchedule): {
  scheduleKind: string;
  scheduleValue: string;
  scheduleJson: string;
} {
  const json = JSON.stringify(schedule);
  let value = '';
  if (schedule.kind === 'hourly') value = String(schedule.minute);
  else if (schedule.kind === 'weekly') value = `${schedule.weekday}:${schedule.time}`;
  else value = schedule.time;
  return { scheduleKind: schedule.kind, scheduleValue: value, scheduleJson: json };
}

export function routineFromDb(
  db: SqliteDb,
  routineService: RoutineScheduler | null,
  id: string,
  userId: string,
): RoutineContract | null {
  const row = getRoutine(db, id, userId);
  if (!row) return null;
  const latest = getLatestRoutineRun(db, id);
  const contract = routineDbRowToContract(row, latest);
  const nextDate = routineService?.nextRunAt(id) ?? null;
  contract.nextRunAt = nextDate ? nextDate.getTime() : null;
  return contract;
}

export function validateRoutineInput(
  db: SqliteDb,
  body: any,
  partial: boolean,
  userId?: string,
): void {
  if (!body || typeof body !== 'object') {
    throw new Error('Request body must be an object');
  }
  if (!partial || body.name !== undefined) {
    if (typeof body.name !== 'string' || !body.name.trim()) {
      throw new Error('name is required');
    }
  }
  if (!partial || body.prompt !== undefined) {
    if (typeof body.prompt !== 'string' || !body.prompt.trim()) {
      throw new Error('prompt is required');
    }
  }
  if (!partial || body.schedule !== undefined) {
    validateRoutineSchedule(body.schedule);
  }
  if (!partial || body.target !== undefined) {
    validateRoutineTarget(body.target);
    if (body.target.mode === 'reuse' && userId) {
      const proj = getProject(db, body.target.projectId, userId);
      if (!proj) throw new Error(`target project ${body.target.projectId} not found`);
    }
  }
}

export function registerRoutineRoutes(
  app: Express,
  deps: RegisterRoutineRoutesDeps,
): void {
  const { db, routineService, getResolvedPort, isLocalSameOrigin } = deps;

  app.get('/api/routines', (req, res) => {
    if (!isLocalSameOrigin(req, getResolvedPort())) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    try {
      const rows = listRoutines(db, user.userId);
      const routines = rows.map((row) => {
        const latest = getLatestRoutineRun(db, row.id);
        const contract = routineDbRowToContract(row, latest);
        const nextDate = routineService?.nextRunAt(row.id) ?? null;
        contract.nextRunAt = nextDate ? nextDate.getTime() : null;
        return contract;
      });
      res.json({ routines });
    } catch (err) {
      res.status(500).json({ error: String(err?.message ?? err) });
    }
  });

  app.post('/api/routines', (req, res) => {
    if (!isLocalSameOrigin(req, getResolvedPort())) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    try {
      const body = req.body || {};
      validateRoutineInput(db, body, false, user.userId);
      const id = `routine-${randomUUID()}`;
      const now = Date.now();
      const scheduleCols = scheduleToDbCols(body.schedule);
      insertRoutine(db, {
        id,
        userId: user.userId,
        name: body.name.trim(),
        prompt: body.prompt,
        ...scheduleCols,
        projectMode: body.target.mode,
        projectId: body.target.mode === 'reuse' ? body.target.projectId : null,
        skillId: body.skillId ?? null,
        agentId: body.agentId ?? null,
        enabled: body.enabled !== false,
        createdAt: now,
        updatedAt: now,
      });
      routineService?.rescheduleOne(id);
      const routine = routineFromDb(db, routineService, id, user.userId);
      res.status(201).json({ routine });
    } catch (err) {
      res.status(400).json({ error: String(err?.message ?? err) });
    }
  });

  app.get('/api/routines/:id', (req, res) => {
    if (!isLocalSameOrigin(req, getResolvedPort())) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    const routine = routineFromDb(db, routineService, req.params.id, user.userId);
    if (!routine) return res.status(404).json({ error: 'routine not found' });
    res.json({ routine });
  });

  app.patch('/api/routines/:id', (req, res) => {
    if (!isLocalSameOrigin(req, getResolvedPort())) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    try {
      const existing = getRoutine(db, req.params.id, user.userId);
      if (!existing) return res.status(404).json({ error: 'routine not found' });
      const body = req.body || {};
      validateRoutineInput(db, body, true, user.userId);
      const patch: Record<string, any> = {};
      if (body.name !== undefined) patch.name = body.name.trim();
      if (body.prompt !== undefined) patch.prompt = body.prompt;
      if (body.schedule !== undefined) {
        const cols = scheduleToDbCols(body.schedule);
        patch.scheduleKind = cols.scheduleKind;
        patch.scheduleValue = cols.scheduleValue;
        patch.scheduleJson = cols.scheduleJson;
      }
      if (body.target !== undefined) {
        patch.projectMode = body.target.mode;
        patch.projectId = body.target.mode === 'reuse' ? body.target.projectId : null;
      }
      if (body.skillId !== undefined) patch.skillId = body.skillId ?? null;
      if (body.agentId !== undefined) patch.agentId = body.agentId ?? null;
      if (body.enabled !== undefined) patch.enabled = Boolean(body.enabled);
      updateRoutine(db, req.params.id, user.userId, patch);
      routineService?.rescheduleOne(req.params.id);
      const routine = routineFromDb(db, routineService, req.params.id, user.userId);
      res.json({ routine });
    } catch (err) {
      res.status(400).json({ error: String(err?.message ?? err) });
    }
  });

  app.delete('/api/routines/:id', (req, res) => {
    if (!isLocalSameOrigin(req, getResolvedPort())) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    routineService?.unschedule(req.params.id);
    const removed = dbDeleteRoutine(db, req.params.id, user.userId);
    if (!removed) return res.status(404).json({ error: 'routine not found' });
    res.status(204).end();
  });

  app.post('/api/routines/:id/run', async (req, res) => {
    if (!isLocalSameOrigin(req, getResolvedPort())) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    try {
      if (!routineService) throw new Error('routine service unavailable');
      const existing = getRoutine(db, req.params.id, user.userId);
      if (!existing) return res.status(404).json({ error: 'routine not found' });
      const start = await routineService.runNow(req.params.id);
      const latest = getLatestRoutineRun(db, req.params.id);
      const routine = routineFromDb(db, routineService, req.params.id, user.userId);
      res.status(202).json({
        routine,
        run: latest,
        projectId: start.projectId,
        conversationId: start.conversationId,
        agentRunId: start.agentRunId,
      });
    } catch (err) {
      res.status(500).json({ error: String(err?.message ?? err) });
    }
  });

  app.get('/api/routines/:id/runs', (req, res) => {
    if (!isLocalSameOrigin(req, getResolvedPort())) {
      return res.status(403).json({ error: 'cross-origin request rejected' });
    }
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    const existing = getRoutine(db, req.params.id, user.userId);
    if (!existing) return res.status(404).json({ error: 'routine not found' });
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const runs = listRoutineRuns(db, req.params.id, limit);
    res.json({ runs });
  });
}
