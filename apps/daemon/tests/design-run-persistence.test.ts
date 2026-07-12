import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { closeDatabase, getAgentRun, listAgentRunAuditEvents, listAgentRunEvents, openDatabase } from '../src/db.js';
import { createDesignRunStore } from '../src/ai/tasks/design-run-store.js';

let dataDir: string | null = null;

afterEach(() => {
  closeDatabase();
  if (dataDir) rmSync(dataDir, { recursive: true, force: true });
  dataDir = null;
});

function freshStore() {
  dataDir = mkdtempSync(path.join(tmpdir(), 'od-design-run-persistence-'));
  const db = openDatabase(process.cwd(), { dataDir });
  return { db, store: createDesignRunStore(db, () => new Date('2026-07-12T00:00:00.000Z')) };
}

describe('persisted Design Run store', () => {
  it('creates or reuses one ticketed run and replays strict persisted events', () => {
    const { db, store } = freshStore();
    const first = store.create({ projectId: 'project_1', userId: 'user_1', agentId: 'ppt', action: 'generate', ticketId: 'ticket_1', traceId: 'trace_1' });
    const second = store.create({ projectId: 'project_1', userId: 'user_1', agentId: 'ppt', action: 'generate', ticketId: 'ticket_1', traceId: 'trace_ignored' });
    expect(first.created).toBe(true);
    expect(second).toMatchObject({ created: false, run: { id: first.run.id, traceId: 'trace_1' } });

    store.append(first.run.id, { stage: 'created', kind: 'started' });
    store.appendAudit(first.run.id, {
      category: 'sop',
      eventName: 'sop.ppt_generate',
      decision: 'accepted',
      metadata: { sopVersion: 'ppt_generate_v1' },
    });
    store.append(first.run.id, { stage: 'brief_analyzed', kind: 'completed' });
    expect(listAgentRunEvents(db, first.run.id)).toHaveLength(2);
    expect(listAgentRunAuditEvents(db, first.run.id).map((event) => event.eventName)).toEqual([
      'lifecycle.created', 'sop.ppt_generate',
    ]);
    expect((db.prepare(`SELECT sequence FROM agent_run_events WHERE run_id = ? ORDER BY sequence`).all(first.run.id) as Array<{ sequence: number }>)
      .map((event) => event.sequence)).toEqual([1, 2, 3, 4]);
    closeDatabase();
    const reopened = openDatabase(process.cwd(), { dataDir: dataDir! });
    const replayed = createDesignRunStore(reopened).get(first.run.id);
    expect(replayed?.events.map((event) => event.sequence)).toEqual([1, 2]);
    expect(replayed?.events.map((event) => event.stage)).toEqual(['created', 'brief_analyzed']);
    expect(listAgentRunAuditEvents(reopened, first.run.id).map((event) => event.eventName)).toEqual([
      'lifecycle.created', 'sop.ppt_generate',
    ]);
  });

  it('reconciles incomplete runs exactly once without changing terminal runs', () => {
    const { db, store } = freshStore();
    const incomplete = store.create({ projectId: 'project_1', userId: 'user_1', agentId: 'ppt', action: 'generate', ticketId: 'ticket_1' });
    const completed = store.create({ projectId: 'project_2', userId: 'user_2', agentId: 'ppt', action: 'generate', ticketId: 'ticket_2' });
    store.append(incomplete.run.id, { stage: 'created', kind: 'started' });
    store.append(completed.run.id, { stage: 'created', kind: 'started' });
    store.append(completed.run.id, { stage: 'completed', kind: 'completed' });

    const recreated = createDesignRunStore(db, () => new Date('2026-07-12T00:01:00.000Z'));
    expect(recreated.reconcile()).toBe(1);
    expect(recreated.reconcile()).toBe(0);
    expect(getAgentRun(db, incomplete.run.id)?.status).toBe('interrupted');
    expect(recreated.get(incomplete.run.id)?.events.at(-1)).toMatchObject({ stage: 'interrupted', kind: 'interrupted', sequence: 2 });
    expect(getAgentRun(db, completed.run.id)?.status).toBe('completed');
    expect(recreated.get(completed.run.id)?.events).toHaveLength(2);
  });
});
