import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createPptRevisionStore } from '../src/ai/artifacts/ppt-revision-store.js';
import { createPptRevisionSnapshot } from '../src/ai/ppt/revision.js';
import { closeDatabase, createArtifactVersion, openDatabase, type SqliteDb } from '../src/db.js';

describe('PPT revision store', () => {
  let dataDir = '';
  let db: SqliteDb;

  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-ppt-revision-store-'));
    db = openDatabase(process.cwd(), { dataDir });
  });

  afterEach(() => {
    closeDatabase();
    rmSync(dataDir, { recursive: true, force: true });
  });

  it('rejects snapshots and lookups whose project or artifact references do not match', () => {
    const store = createPptRevisionStore({ db });
    const snapshot = createPptRevisionSnapshot({ artifactId: 'ppt_one', pptxFile: 'one.pptx', previewFile: 'one.html', spec: fixtureSpec() });
    const stored = store.create({ projectId: 'project_one', artifactId: 'ppt_one', userId: 'user_one', snapshot });

    expect(store.get({ projectId: 'project_two', artifactId: 'ppt_one', revisionId: stored.id })).toBeNull();
    expect(store.get({ projectId: 'project_one', artifactId: 'ppt_two', revisionId: stored.id })).toBeNull();
    expect(store.list({ projectId: 'project_two', artifactId: 'ppt_one' })).toEqual([]);
    expect(() => store.create({ projectId: 'project_one', artifactId: 'ppt_two', userId: 'user_one', snapshot })).toThrow('does not match artifact');
  });

  it('deletes only the newly-created revision identified by project and artifact', () => {
    const store = createPptRevisionStore({ db });
    const one = store.create({ projectId: 'project_one', artifactId: 'ppt_one', userId: 'user_one', snapshot: createPptRevisionSnapshot({ artifactId: 'ppt_one', pptxFile: 'one.pptx', previewFile: 'one.html', spec: fixtureSpec() }) });
    const two = store.create({ projectId: 'project_one', artifactId: 'ppt_one', userId: 'user_one', snapshot: createPptRevisionSnapshot({ artifactId: 'ppt_one', pptxFile: 'two.pptx', previewFile: 'two.html', spec: fixtureSpec() }) });
    createArtifactVersion(db, { projectId: 'project_two', artifactId: 'ppt_two', snapshotJson: JSON.stringify(createPptRevisionSnapshot({ artifactId: 'ppt_two', pptxFile: 'other.pptx', previewFile: 'other.html', spec: fixtureSpec() })), source: 'manual-edit', createdBy: 'user_two' });

    expect(store.delete({ projectId: 'project_one', artifactId: 'ppt_one', revisionId: two.id })).toBe(true);
    expect(store.get({ projectId: 'project_one', artifactId: 'ppt_one', revisionId: one.id })).not.toBeNull();
    expect(store.get({ projectId: 'project_one', artifactId: 'ppt_one', revisionId: two.id })).toBeNull();
    expect(store.delete({ projectId: 'project_one', artifactId: 'ppt_two', revisionId: one.id })).toBe(false);
    expect(store.list({ projectId: 'project_two', artifactId: 'ppt_two' })).toHaveLength(1);
  });

  it('lists only valid PPT artifacts when another artifact snapshot is not a PPT revision', () => {
    const store = createPptRevisionStore({ db });
    const snapshot = createPptRevisionSnapshot({ artifactId: 'ppt_one', pptxFile: 'one.pptx', previewFile: 'one.html', spec: fixtureSpec() });
    const stored = store.create({ projectId: 'project_one', artifactId: 'ppt_one', userId: 'user_one', snapshot });
    createArtifactVersion(db, {
      projectId: 'project_one', artifactId: 'non_ppt_artifact', snapshotJson: JSON.stringify({ document: 'not a ppt revision' }), source: 'manual-edit', createdBy: 'user_one',
    });

    expect(store.listArtifacts({ projectId: 'project_one' })).toEqual([{ artifactId: 'ppt_one', revision: stored }]);
  });
});

function fixtureSpec() {
  return {
    title: 'Revision fixture',
    language: 'en-US' as const,
    scenario: 'product' as const,
    templatePack: { id: 'product-system' as const, name: 'Product', rhythm: 'clear', proofPattern: 'proof', preferredTypes: ['content' as const] },
    theme: { id: 'enterprise-stable' as const, style: 'stable', primaryColor: '123456', accentColor: '654321', backgroundColor: 'FFFFFF', textColor: '111111', fontFamily: 'Arial' },
    slides: [{ type: 'cover' as const, title: 'Cover', bullets: ['A'] }, { type: 'closing' as const, title: 'Closing', bullets: ['B'] }],
  };
}
