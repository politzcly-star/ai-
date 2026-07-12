import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';

import {
  AGENT_RUN_RETENTION_DAYS,
  getAgentRun,
  listAgentRunAuditEvents,
  listAgentRunEvents,
  upgradeAgentRunAuditSchema,
  type SqliteDb,
} from '../src/db.js';
import { createDesignRunStore } from '../src/ai/tasks/design-run-store.js';

const databases: SqliteDb[] = [];

afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});

function legacyDatabase(): SqliteDb {
  const db = new Database(':memory:');
  databases.push(db);
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE agent_runs (
      id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      action TEXT NOT NULL,
      ticket_id TEXT NOT NULL,
      trace_id TEXT NOT NULL,
      status TEXT NOT NULL,
      cancel_requested INTEGER NOT NULL DEFAULT 0,
      persistence_started INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      completed_at INTEGER,
      UNIQUE(agent_id, project_id, action, ticket_id)
    );
    CREATE TABLE agent_run_events (
      run_id TEXT NOT NULL,
      sequence INTEGER NOT NULL,
      timestamp INTEGER NOT NULL,
      stage TEXT NOT NULL,
      kind TEXT NOT NULL,
      PRIMARY KEY(run_id, sequence),
      FOREIGN KEY(run_id) REFERENCES agent_runs(id) ON DELETE CASCADE
    );
  `);
  return db;
}

function protectedStore(now = new Date('2026-07-12T00:00:00.000Z')) {
  const db = legacyDatabase();
  upgradeAgentRunAuditSchema(db);
  return { db, store: createDesignRunStore(db, () => now) };
}

describe('Design Run persistence protection', () => {
  it('upgrades an O1-A-shaped database additively and idempotently', () => {
    const db = legacyDatabase();
    db.prepare(`INSERT INTO agent_runs
      (id, agent_id, project_id, user_id, action, ticket_id, trace_id, status, created_at, updated_at)
      VALUES ('legacy_run', 'ppt', 'project_1', 'user_1', 'generate', 'ticket_1', 'trace_1', 'running', 1, 1)`).run();
    db.prepare(`INSERT INTO agent_run_events (run_id, sequence, timestamp, stage, kind)
      VALUES ('legacy_run', 1, 1, 'created', 'started')`).run();

    upgradeAgentRunAuditSchema(db);
    upgradeAgentRunAuditSchema(db);

    const eventColumns = new Set((db.prepare(`PRAGMA table_info(agent_run_events)`).all() as Array<{ name: string }>).map((column) => column.name));
    for (const name of ['workflow_sequence', 'category', 'event_name', 'decision', 'trace_id', 'span_id', 'metadata_json']) {
      expect(eventColumns.has(name)).toBe(true);
    }
    expect(listAgentRunEvents(db, 'legacy_run')).toEqual([expect.objectContaining({
      runId: 'legacy_run', sequence: 1, overallSequence: 1, stage: 'created',
    })]);
  });

  it('reuses the same ticket and creates stable failed rejection runs for user and project limits', () => {
    const { db, store } = protectedStore();
    const active = store.create({
      projectId: 'project_1', userId: 'user_1', agentId: 'ppt', action: 'generate', ticketId: 'ticket_active',
    });
    const same = store.create({
      projectId: 'project_1', userId: 'user_1', agentId: 'ppt', action: 'generate', ticketId: 'ticket_active',
    });
    expect(same).toMatchObject({ created: false, rejection: null, run: { id: active.run.id } });

    const userRejected = store.create({
      projectId: 'project_2', userId: 'user_1', agentId: 'ppt', action: 'generate', ticketId: 'ticket_user_limit',
    });
    const userRetry = store.create({
      projectId: 'project_2', userId: 'user_1', agentId: 'ppt', action: 'generate', ticketId: 'ticket_user_limit',
    });
    expect(userRejected).toMatchObject({ created: true, rejection: 'user', run: { status: 'failed', rejection: 'user' } });
    expect(userRetry).toMatchObject({ created: false, rejection: 'user', run: { id: userRejected.run.id } });

    const projectRejected = store.create({
      projectId: 'project_1', userId: 'user_2', agentId: 'ppt', action: 'generate', ticketId: 'ticket_project_limit',
    });
    expect(projectRejected).toMatchObject({ created: true, rejection: 'project', run: { status: 'failed', rejection: 'project' } });
    for (const rejected of [userRejected, projectRejected]) {
      expect(listAgentRunAuditEvents(db, rejected.run.id)).toEqual([expect.objectContaining({
        category: 'boundary', eventName: 'boundary.limit.rejected', decision: 'rejected',
      })]);
      expect(listAgentRunEvents(db, rejected.run.id)).toEqual([]);
    }
  });

  it('keeps audit overall sequence separate from replayable workflow sequence', () => {
    const { db, store } = protectedStore();
    const created = store.create({
      projectId: 'project_1', userId: 'user_1', agentId: 'ppt', action: 'generate', ticketId: 'ticket_1',
    });
    store.append(created.run.id, { stage: 'created', kind: 'started' });
    store.appendAudit(created.run.id, {
      category: 'boundary',
      eventName: 'boundary.input.accepted',
      decision: 'accepted',
      metadata: { promptChars: 10, promptBytes: 10 },
    });
    store.append(created.run.id, { stage: 'brief_analyzed', kind: 'completed' });

    expect(store.get(created.run.id)?.events.map((event) => event.sequence)).toEqual([1, 2]);
    expect((db.prepare(`SELECT sequence, workflow_sequence FROM agent_run_events
      WHERE run_id = ? ORDER BY sequence`).all(created.run.id) as Array<{ sequence: number; workflow_sequence: number | null }>))
      .toEqual([
        { sequence: 1, workflow_sequence: null },
        { sequence: 2, workflow_sequence: 1 },
        { sequence: 3, workflow_sequence: null },
        { sequence: 4, workflow_sequence: 2 },
      ]);
  });

  it('deletes only terminal runs older than 90 days and their events', () => {
    const now = new Date('2026-07-12T00:00:00.000Z');
    const { db, store } = protectedStore(now);
    const old = store.create({ projectId: 'old_project', userId: 'old_user', agentId: 'ppt', action: 'generate', ticketId: 'old_ticket' });
    const recent = store.create({ projectId: 'recent_project', userId: 'recent_user', agentId: 'ppt', action: 'generate', ticketId: 'recent_ticket' });
    const active = store.create({ projectId: 'active_project', userId: 'active_user', agentId: 'ppt', action: 'generate', ticketId: 'active_ticket' });
    store.append(old.run.id, { stage: 'completed', kind: 'completed' });
    store.append(recent.run.id, { stage: 'completed', kind: 'completed' });
    const day = 24 * 60 * 60 * 1000;
    db.prepare(`UPDATE agent_runs SET completed_at = ? WHERE id = ?`).run(now.getTime() - (AGENT_RUN_RETENTION_DAYS + 1) * day, old.run.id);
    db.prepare(`UPDATE agent_runs SET completed_at = ? WHERE id = ?`).run(now.getTime() - (AGENT_RUN_RETENTION_DAYS - 1) * day, recent.run.id);

    const removed = store.cleanupTerminal();
    expect(removed.runs).toBe(1);
    expect(removed.events).toBeGreaterThan(0);
    expect(getAgentRun(db, old.run.id)).toBeNull();
    expect(getAgentRun(db, recent.run.id)).not.toBeNull();
    expect(getAgentRun(db, active.run.id)?.status).toBe('created');
  });
});
