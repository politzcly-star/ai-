import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  closeDatabase,
  getUserPetPreference,
  openDatabase,
  upsertUserPetPreference,
  type SqliteDb,
} from '../src/db.js';
import { validateUserPetConfig } from '../src/user-pet-routes.js';

function seedUser(db: SqliteDb, id: string): void {
  const now = Date.now();
  db.prepare(
    `INSERT INTO users (id, email, password_hash, created_at, updated_at)
     VALUES (?, ?, 'hash', ?, ?)`,
  ).run(id, `${id}@example.test`, now, now);
}

describe('user pet preferences', () => {
  let dataDir: string;
  let db: SqliteDb;

  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-user-pet-'));
    db = openDatabase('/tmp/nonexistent-repo', { dataDir });
  });

  afterEach(() => {
    closeDatabase();
  });

  it('stores the same public pet as separate per-user adoption state', () => {
    seedUser(db, 'user-a');
    seedUser(db, 'user-b');

    upsertUserPetPreference(db, 'user-a', {
      adopted: true,
      enabled: true,
      petId: 'custom',
      custom: {
        name: 'Shared Pet',
        glyph: 'A',
        accent: '#111111',
        greeting: 'hello a',
      },
    });
    upsertUserPetPreference(db, 'user-b', {
      adopted: true,
      enabled: false,
      petId: 'custom',
      custom: {
        name: 'Shared Pet',
        glyph: 'B',
        accent: '#222222',
        greeting: 'hello b',
      },
    });

    expect(getUserPetPreference(db, 'user-a')).toMatchObject({
      enabled: true,
      custom: { glyph: 'A', greeting: 'hello a' },
    });
    expect(getUserPetPreference(db, 'user-b')).toMatchObject({
      enabled: false,
      custom: { glyph: 'B', greeting: 'hello b' },
    });
  });

  it('sanitizes persisted pet fields before route writes', () => {
    const pet = validateUserPetConfig({
      adopted: true,
      enabled: true,
      petId: 'custom',
      custom: {
        name: '  Buddy  ',
        glyph: 'P',
        accent: '#abcdef',
        greeting: 'hi',
        imageUrl: 'https://example.test/not-local.png',
        frames: 999,
        fps: -1,
        atlas: {
          cols: 8,
          rows: 9,
          rowsDef: [{ index: 20, id: 'idle', frames: 99, fps: 99 }],
        },
      },
    });

    expect(pet).toEqual({
      adopted: true,
      enabled: true,
      petId: 'custom',
      custom: {
        name: 'Buddy',
        glyph: 'P',
        accent: '#abcdef',
        greeting: 'hi',
        frames: 24,
        fps: 1,
        atlas: {
          cols: 8,
          rows: 9,
          rowsDef: [{ index: 8, id: 'idle', frames: 8, fps: 30 }],
        },
      },
    });
  });
});
