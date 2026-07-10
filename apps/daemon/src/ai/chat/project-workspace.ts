import path from 'node:path';

type ProjectRecord = {
  metadata?: ProjectMetadata | null;
} | null | undefined;

type ProjectMetadata = {
  baseDir?: unknown;
  [key: string]: unknown;
};

type ProjectFile = {
  name: string;
  [key: string]: unknown;
};

export type ChatProjectWorkspaceResult =
  | {
      ok: true;
      cwd: string | null;
      existingProjectFiles: ProjectFile[];
    }
  | {
      ok: false;
      code: 'PROJECT_NOT_FOUND';
      message: string;
    };

export interface ResolveChatProjectWorkspaceOptions {
  db: unknown;
  projectId?: unknown;
  userId?: unknown;
  projectsDir: string;
  getProject: (db: unknown, projectId: string, userId?: unknown) => ProjectRecord;
  ensureProject: (projectsRoot: string, projectId: string) => Promise<string>;
  listFiles: (
    projectsRoot: string,
    projectId: string,
    opts?: { metadata?: ProjectMetadata | null },
  ) => Promise<ProjectFile[]>;
}

const projectNotFound = (): ChatProjectWorkspaceResult => ({
  ok: false,
  code: 'PROJECT_NOT_FOUND',
  message: '\u9879\u76ee\u4e0d\u5b58\u5728\u6216\u65e0\u6743\u8bbf\u95ee',
});

export async function resolveChatProjectWorkspace(
  options: ResolveChatProjectWorkspaceOptions,
): Promise<ChatProjectWorkspaceResult> {
  const { db, projectId, userId, projectsDir, getProject, ensureProject, listFiles } = options;
  if (typeof projectId !== 'string' || !projectId) {
    return { ok: true, cwd: null, existingProjectFiles: [] };
  }

  try {
    if (userId) {
      const chatProject = getProject(db, projectId, userId);
      if (!chatProject) return projectNotFound();
      return await resolveProjectFiles({ chatProject, projectId, projectsDir, ensureProject, listFiles });
    }

    const chatProject = getProject(db, projectId);
    return await resolveProjectFiles({ chatProject, projectId, projectsDir, ensureProject, listFiles });
  } catch {
    return { ok: true, cwd: null, existingProjectFiles: [] };
  }
}

async function resolveProjectFiles(options: {
  chatProject: ProjectRecord;
  projectId: string;
  projectsDir: string;
  ensureProject: ResolveChatProjectWorkspaceOptions['ensureProject'];
  listFiles: ResolveChatProjectWorkspaceOptions['listFiles'];
}): Promise<ChatProjectWorkspaceResult> {
  const { chatProject, projectId, projectsDir, ensureProject, listFiles } = options;
  const chatMeta = chatProject?.metadata;
  if (chatMeta?.baseDir) {
    const cwd = path.normalize(chatMeta.baseDir as string);
    const existingProjectFiles = await listFiles(projectsDir, projectId, { metadata: chatMeta });
    return { ok: true, cwd, existingProjectFiles };
  }

  const cwd = await ensureProject(projectsDir, projectId);
  const existingProjectFiles = await listFiles(projectsDir, projectId);
  return { ok: true, cwd, existingProjectFiles };
}
