import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  closeDatabase,
  insertConversation,
  insertProject,
  listMessages,
  openDatabase,
} from '../src/db.js';

let tempDir: string | null = null;

afterEach(() => {
  closeDatabase();
  if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
  tempDir = null;
});

describe('message event normalization', () => {
  it('preserves valid event arrays', () => {
    const db = seededDb();
    insertRawMessage(db, 'valid', JSON.stringify([{ kind: 'text', text: 'hello' }]));

    expect(listMessages(db, 'conversation-1')[0]?.events).toEqual([
      { kind: 'text', text: 'hello' },
    ]);
  });

  it('fails closed when persisted events JSON is an object', () => {
    const db = seededDb();
    insertRawMessage(db, 'legacy-object', JSON.stringify({ kind: 'text', text: 'hello' }));

    expect(listMessages(db, 'conversation-1')[0]?.events).toBeUndefined();
  });
});

function seededDb() {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'od-message-events-'));
  const db = openDatabase(tempDir);
  insertProject(db, {
    id: 'project-1',
    userId: 'user-1',
    name: 'Project',
    createdAt: 1,
    updatedAt: 1,
  });
  insertConversation(db, {
    id: 'conversation-1',
    projectId: 'project-1',
    title: 'Chat',
    createdAt: 1,
    updatedAt: 1,
  });
  return db;
}

function insertRawMessage(
  db: ReturnType<typeof openDatabase>,
  id: string,
  eventsJson: string,
) {
  db.prepare(
    `INSERT INTO messages
       (id, conversation_id, role, content, events_json, position, created_at)
     VALUES (?, 'conversation-1', 'assistant', '', ?, 0, 1)`,
  ).run(id, eventsJson);
}
