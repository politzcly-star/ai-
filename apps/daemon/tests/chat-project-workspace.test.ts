import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resolveChatProjectWorkspace } from '../src/ai/chat/project-workspace.js';

function createDeps(overrides: Record<string, unknown> = {}) {
  const deps = {
    db: { label: 'db' },
    projectsDir: path.join('tmp', 'projects'),
    getProject: vi.fn(),
    ensureProject: vi.fn(async (_projectsRoot: string, projectId: string) => path.join('tmp', 'projects', projectId)),
    listFiles: vi.fn(async () => [{ name: 'index.html' }]),
    ...overrides,
  };
  return deps;
}

describe('resolveChatProjectWorkspace', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('returns an empty workspace when projectId is missing', async () => {
    const deps = createDeps();

    await expect(resolveChatProjectWorkspace(deps)).resolves.toEqual({
      ok: true,
      cwd: null,
      existingProjectFiles: [],
    });
    expect(deps.getProject).not.toHaveBeenCalled();
    expect(deps.ensureProject).not.toHaveBeenCalled();
    expect(deps.listFiles).not.toHaveBeenCalled();
  });

  it('returns PROJECT_NOT_FOUND when a user-scoped project lookup misses', async () => {
    const deps = createDeps({
      getProject: vi.fn(() => null),
    });

    await expect(resolveChatProjectWorkspace({
      ...deps,
      projectId: 'proj_1',
      userId: 'usr_1',
    })).resolves.toEqual({
      ok: false,
      code: 'PROJECT_NOT_FOUND',
      message: '项目不存在或无权访问',
    });
    expect(deps.getProject).toHaveBeenCalledWith(deps.db, 'proj_1', 'usr_1');
    expect(deps.ensureProject).not.toHaveBeenCalled();
    expect(deps.listFiles).not.toHaveBeenCalled();
  });

  it('uses linked baseDir and metadata-scoped listing for a user-scoped project', async () => {
    const metadata = { baseDir: path.join('tmp', 'linked', '..', 'repo'), marker: 'm' };
    const files = [{ name: 'src/App.tsx' }];
    const deps = createDeps({
      getProject: vi.fn(() => ({ metadata })),
      listFiles: vi.fn(async () => files),
    });

    await expect(resolveChatProjectWorkspace({
      ...deps,
      projectId: 'proj_linked',
      userId: 'usr_1',
    })).resolves.toEqual({
      ok: true,
      cwd: path.normalize(metadata.baseDir),
      existingProjectFiles: files,
    });
    expect(deps.getProject).toHaveBeenCalledWith(deps.db, 'proj_linked', 'usr_1');
    expect(deps.ensureProject).not.toHaveBeenCalled();
    expect(deps.listFiles).toHaveBeenCalledWith(deps.projectsDir, 'proj_linked', { metadata });
  });

  it('ensures and lists a normal user-scoped project', async () => {
    const files = [{ name: 'artifact.html' }];
    const deps = createDeps({
      getProject: vi.fn(() => ({ metadata: { kind: 'website' } })),
      ensureProject: vi.fn(async () => path.join('tmp', 'projects', 'proj_normal')),
      listFiles: vi.fn(async () => files),
    });

    await expect(resolveChatProjectWorkspace({
      ...deps,
      projectId: 'proj_normal',
      userId: 'usr_1',
    })).resolves.toEqual({
      ok: true,
      cwd: path.join('tmp', 'projects', 'proj_normal'),
      existingProjectFiles: files,
    });
    expect(deps.getProject).toHaveBeenCalledWith(deps.db, 'proj_normal', 'usr_1');
    expect(deps.ensureProject).toHaveBeenCalledWith(deps.projectsDir, 'proj_normal');
    expect(deps.listFiles).toHaveBeenCalledWith(deps.projectsDir, 'proj_normal');
  });

  it('uses linked baseDir without a userId', async () => {
    const metadata = { baseDir: path.join('tmp', 'folder-import') };
    const deps = createDeps({
      getProject: vi.fn(() => ({ metadata })),
    });

    await expect(resolveChatProjectWorkspace({
      ...deps,
      projectId: 'proj_linked',
    })).resolves.toMatchObject({
      ok: true,
      cwd: path.normalize(metadata.baseDir),
    });
    expect(deps.getProject).toHaveBeenCalledWith(deps.db, 'proj_linked');
    expect(deps.ensureProject).not.toHaveBeenCalled();
    expect(deps.listFiles).toHaveBeenCalledWith(deps.projectsDir, 'proj_linked', { metadata });
  });

  it('ensures and lists a normal project without a userId', async () => {
    const deps = createDeps({
      getProject: vi.fn(() => ({ metadata: null })),
    });

    await expect(resolveChatProjectWorkspace({
      ...deps,
      projectId: 'proj_normal',
    })).resolves.toMatchObject({
      ok: true,
      cwd: path.join('tmp', 'projects', 'proj_normal'),
    });
    expect(deps.getProject).toHaveBeenCalledWith(deps.db, 'proj_normal');
    expect(deps.ensureProject).toHaveBeenCalledWith(deps.projectsDir, 'proj_normal');
    expect(deps.listFiles).toHaveBeenCalledWith(deps.projectsDir, 'proj_normal');
  });

  it('falls back to a null cwd and empty files when ensureProject throws', async () => {
    const deps = createDeps({
      getProject: vi.fn(() => ({ metadata: null })),
      ensureProject: vi.fn(async () => {
        throw new Error('boom');
      }),
    });

    await expect(resolveChatProjectWorkspace({
      ...deps,
      projectId: 'proj_normal',
    })).resolves.toEqual({
      ok: true,
      cwd: null,
      existingProjectFiles: [],
    });
  });

  it('falls back to a null cwd and empty files when listFiles throws', async () => {
    const metadata = { baseDir: path.join('tmp', 'linked') };
    const deps = createDeps({
      getProject: vi.fn(() => ({ metadata })),
      listFiles: vi.fn(async () => {
        throw new Error('boom');
      }),
    });

    await expect(resolveChatProjectWorkspace({
      ...deps,
      projectId: 'proj_linked',
    })).resolves.toEqual({
      ok: true,
      cwd: null,
      existingProjectFiles: [],
    });
  });
});
