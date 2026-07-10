import type http from 'node:http';
import { randomUUID } from 'node:crypto';
import path from 'node:path';

import JSZip from 'jszip';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { hashToken } from '../src/auth.js';
import {
  closeDatabase,
  createSession,
  createUser,
  getDb,
  insertProject,
} from '../src/db.js';
import { writeProjectFile } from '../src/projects.js';
import { startServer } from '../src/server.js';

type TestIdentity = {
  authHeader: string;
  projectId: string;
  userId: string;
};

type PreviewResponse = {
  kind?: string;
  title?: string;
  sections?: Array<{ title?: string; lines?: string[] }>;
  error?: { code?: string; message?: string } | string;
};

function compactId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function projectsRoot(): string {
  const dataDir = process.env.OD_DATA_DIR;
  if (!dataDir) throw new Error('OD_DATA_DIR is required for daemon route tests');
  return path.join(dataDir, 'projects');
}

async function zipBuffer(entries: Record<string, string>): Promise<Buffer> {
  const zip = new JSZip();
  for (const [name, content] of Object.entries(entries)) {
    zip.file(name, content);
  }
  return zip.generateAsync({ type: 'nodebuffer' });
}

function seedProjectWithUser(displayName = 'Document preview route test'): TestIdentity {
  const db = getDb();
  const userId = compactId('usr_preview_route');
  const projectId = compactId('proj_preview_route');
  const token = compactId('tok_preview_route');
  const now = Date.now();

  createUser(db, {
    id: userId,
    email: `${userId}@x.test`,
    passwordHash: 'h',
    displayName,
  });
  createSession(db, {
    id: compactId('sess_preview_route'),
    userId,
    tokenHash: hashToken(token),
    expiresAt: now + 3_600_000,
  });
  insertProject(db, {
    id: projectId,
    userId,
    name: 'Document preview route fixture',
    createdAt: now,
    updatedAt: now,
  });

  return {
    authHeader: `Bearer ${token}`,
    projectId,
    userId,
  };
}

function seedUserOnly(displayName = 'Document preview other user'): Omit<TestIdentity, 'projectId'> {
  const db = getDb();
  const userId = compactId('usr_preview_other');
  const token = compactId('tok_preview_other');
  const now = Date.now();

  createUser(db, {
    id: userId,
    email: `${userId}@x.test`,
    passwordHash: 'h',
    displayName,
  });
  createSession(db, {
    id: compactId('sess_preview_other'),
    userId,
    tokenHash: hashToken(token),
    expiresAt: now + 3_600_000,
  });

  return {
    authHeader: `Bearer ${token}`,
    userId,
  };
}

async function writeProjectBuffer(projectId: string, name: string, buffer: Buffer): Promise<void> {
  await writeProjectFile(projectsRoot(), projectId, name, buffer);
}

async function preview(baseUrl: string, projectId: string, name: string, authHeader?: string): Promise<{
  response: Response;
  body: PreviewResponse;
}> {
  const headers = authHeader ? { Authorization: authHeader } : undefined;
  const response = await fetch(
    `${baseUrl}/api/projects/${encodeURIComponent(projectId)}/files/${encodeURIComponent(name)}/preview`,
    { headers },
  );
  return {
    response,
    body: (await response.json()) as PreviewResponse,
  };
}

describe('GET /api/projects/:id/files/:name/preview route guards', () => {
  let server: http.Server | null = null;
  let baseUrl = '';

  beforeEach(async () => {
    const started = (await startServer({ port: 0, returnServer: true })) as {
      url: string;
      server: http.Server;
    };
    baseUrl = started.url;
    server = started.server;
  });

  afterEach(async () => {
    if (server) {
      await new Promise<void>((resolve) => server?.close(() => resolve()));
      server = null;
    }
    closeDatabase();
  });

  it('returns a docx preview for an owned project file', async () => {
    const ctx = seedProjectWithUser();
    const buffer = await zipBuffer({
      'word/document.xml': `
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body>
            <w:p><w:r><w:t>Hello</w:t></w:r><w:r><w:t>preview</w:t></w:r></w:p>
          </w:body>
        </w:document>
      `,
    });
    await writeProjectBuffer(ctx.projectId, 'owned.docx', buffer);

    const { response, body } = await preview(baseUrl, ctx.projectId, 'owned.docx', ctx.authHeader);

    expect(response.status).toBe(200);
    expect(body).toEqual({
      kind: 'document',
      title: 'owned.docx',
      sections: [
        {
          title: 'Document',
          lines: ['Hello preview'],
        },
      ],
    });
  });

  it('returns 401 when the request is unauthenticated', async () => {
    const ctx = seedProjectWithUser();

    const { response, body } = await preview(baseUrl, ctx.projectId, 'owned.docx');

    expect(response.status).toBe(401);
    expect(body).toEqual({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      },
    });
  });

  it('returns 404 for non-owner and missing projects', async () => {
    const owner = seedProjectWithUser('Document preview owner');
    const other = seedUserOnly();

    const nonOwner = await preview(baseUrl, owner.projectId, 'owned.docx', other.authHeader);
    expect(nonOwner.response.status).toBe(404);
    expect(nonOwner.body).toEqual({ error: 'project not found' });

    const missing = await preview(baseUrl, 'proj_preview_missing', 'owned.docx', owner.authHeader);
    expect(missing.response.status).toBe(404);
    expect(missing.body).toEqual({ error: 'project not found' });
  });

  it('maps missing files to FILE_NOT_FOUND', async () => {
    const ctx = seedProjectWithUser();

    const { response, body } = await preview(baseUrl, ctx.projectId, 'missing.docx', ctx.authHeader);

    expect(response.status).toBe(404);
    expect(body).toMatchObject({
      error: {
        code: 'FILE_NOT_FOUND',
      },
    });
  });

  it('preserves unsupported preview type as BAD_REQUEST with status 415', async () => {
    const ctx = seedProjectWithUser();
    await writeProjectBuffer(ctx.projectId, 'notes.txt', Buffer.from('hello'));

    const { response, body } = await preview(baseUrl, ctx.projectId, 'notes.txt', ctx.authHeader);

    expect(response.status).toBe(415);
    expect(body).toEqual({
      error: {
        code: 'BAD_REQUEST',
        message: 'unsupported preview type',
      },
    });
  });
});
