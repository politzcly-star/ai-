import type http from 'node:http';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startServer } from '../../../src/server.js';
import { hashToken } from '../../../src/auth.js';
import { closeDatabase, createSession, createUser, getDb, insertProject } from '../../../src/db.js';

describe('Word MVP project route', () => {
  let baseUrl: string;
  let server: http.Server;
  let authorization: Record<string, string>;
  let userId: string;

  beforeAll(async () => {
    const started = await startServer({ port: 0, returnServer: true }) as { url: string; server: http.Server };
    baseUrl = started.url;
    server = started.server;
    userId = `word-user-${randomUUID()}`;
    const token = `word-token-${randomUUID()}`;
    createUser(getDb(), { id: userId, email: `${userId}@example.test`, passwordHash: 'test', displayName: 'Word user' });
    createSession(getDb(), { id: `session-${randomUUID()}`, userId, tokenHash: hashToken(token), expiresAt: Date.now() + 60_000 });
    authorization = { authorization: `Bearer ${token}` };
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    closeDatabase();
  });

  it('creates a preview and a structurally valid downloadable DOCX', async () => {
    const id = `word-route-${Date.now()}`;
    const create = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...authorization },
      body: JSON.stringify({ id, name: 'Launch brief', skillId: null, designSystemId: null, metadata: {
        kind: 'word', wordRequirement: 'Explain the launch objective and the owner actions.',
      } }),
    });
    expect(create.status).toBe(200);
    expect(await create.json()).toMatchObject({ project: { metadata: { wordGeneration: {
      status: 'succeeded', preview: 'document.html', document: 'document.docx',
    } } } });

    const [preview, docx] = await Promise.all([
      fetch(`${baseUrl}/api/projects/${id}/raw/document.html`, { headers: authorization }),
      fetch(`${baseUrl}/api/projects/${id}/raw/document.docx`, { headers: authorization }),
    ]);
    expect(preview.status).toBe(200);
    expect(await preview.text()).toContain('data-word-preview');
    expect(docx.headers.get('content-type')).toContain('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    const zip = await JSZip.loadAsync(Buffer.from(await docx.arrayBuffer()));
    expect(await zip.file('word/document.xml')!.async('string')).toContain('Launch brief');
  });

  it('marks generation failed and returns no fake success when artifact storage is invalid', async () => {
    const id = `word-failure-${Date.now()}`;
    const root = mkdtempSync(path.join(tmpdir(), 'word-route-'));
    // `document.html` can be written, then the conflicting DOCX directory
    // makes the second write fail. An existing preview must survive the failed
    // retry instead of being deleted with the partial new write.
    mkdirSync(path.join(root, 'document.docx'));
    writeFileSync(path.join(root, 'document.html'), 'existing preview');
    insertProject(getDb(), {
      id, userId, name: 'Storage failure', skillId: null, designSystemId: null,
      metadata: { kind: 'word', wordRequirement: 'Verify the failure path.', baseDir: root },
      createdAt: Date.now(), updatedAt: Date.now(),
    });
    try {
      const failed = await fetch(`${baseUrl}/api/projects/${id}/word/generate`, { method: 'POST', headers: authorization });
      expect(failed.status).toBe(500);
      expect(await failed.json()).toMatchObject({ error: { code: 'WORD_GENERATION_FAILED' } });
      expect(existsSync(path.join(root, 'document.html'))).toBe(true);
      expect(readFileSync(path.join(root, 'document.html'), 'utf8')).toBe('existing preview');
      const stored = getDb().prepare('SELECT metadata_json AS metadataJson FROM projects WHERE id = ?').get(id) as { metadataJson: string };
      expect(JSON.parse(stored.metadataJson).wordGeneration).toMatchObject({ status: 'failed' });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
