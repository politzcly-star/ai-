// Project / conversation / message / tab persistence — backed by the
// daemon's SQLite store. All writes round-trip through HTTP so projects
// stay coherent across multiple browser tabs and across restarts.
//
// These helpers fail soft (returning null / [] on transport errors) so
// the UI can stay rendered when the daemon is briefly unreachable.

import type { ImportFolderRequest, ImportFolderResponse } from '@taolong/contracts';
import { randomUUID } from '../utils/uuid';
import type {
  ChatMessage,
  Conversation,
  OpenTabsState,
  Project,
  ProjectMetadata,
  ProjectTemplate,
} from '../types';
import { authFetch } from '../api/auth';

export async function listProjects(): Promise<Project[]> {
  try {
    const resp = await authFetch('/api/projects');
    if (!resp.ok) return [];
    const json = (await resp.json()) as { projects: Project[] };
    return json.projects ?? [];
  } catch {
    return [];
  }
}

export async function getProject(id: string): Promise<Project | null> {
  try {
    const resp = await authFetch(`/api/projects/${encodeURIComponent(id)}`);
    if (!resp.ok) return null;
    const json = (await resp.json()) as { project: Project };
    return json.project;
  } catch {
    return null;
  }
}

export async function createProject(input: {
  name: string;
  skillId: string | null;
  designSystemId: string | null;
  pendingPrompt?: string;
  metadata?: ProjectMetadata;
  draftCount?: number;
}): Promise<{ project: Project; conversationId?: string; drafts?: { draftIndex: number; conversationId: string }[] } | null> {
  try {
    // `randomUUID` falls back to `crypto.getRandomValues` / `Math.random`
    // when `crypto.randomUUID` is unavailable. Open Design served over
    // plain HTTP on a LAN IP (Docker / unRAID self-hosting) is a
    // non-secure context, where `crypto.randomUUID` is undefined and
    // calling it directly throws — the surrounding try/catch then turns
    // the Create button into a silent no-op (issue #849).
    const id = randomUUID();
    const resp = await authFetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...input }),
    });
    if (!resp.ok) return null;
    return (await resp.json()) as { project: Project; conversationId?: string; drafts?: { draftIndex: number; conversationId: string }[] };
  } catch {
    return null;
  }
}

export async function importFolderProject(
  input: ImportFolderRequest,
): Promise<ImportFolderResponse | null> {
  try {
    const resp = await authFetch('/api/import/folder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!resp.ok) return null;
    return (await resp.json()) as ImportFolderResponse;
  } catch {
    return null;
  }
}

export async function importClaudeDesignZip(
  file: File,
): Promise<{ project: Project; conversationId: string; entryFile: string } | null> {
  try {
    const form = new FormData();
    form.append('file', file);
    const resp = await authFetch('/api/import/claude-design', {
      method: 'POST',
      body: form,
    });
    if (!resp.ok) return null;
    return (await resp.json()) as {
      project: Project;
      conversationId: string;
      entryFile: string;
    };
  } catch {
    return null;
  }
}

// ---------- templates ----------

export async function listTemplates(): Promise<ProjectTemplate[]> {
  try {
    const resp = await authFetch('/api/templates');
    if (!resp.ok) return [];
    const json = (await resp.json()) as { templates: ProjectTemplate[] };
    return json.templates ?? [];
  } catch {
    return [];
  }
}

export async function getTemplate(id: string): Promise<ProjectTemplate | null> {
  try {
    const resp = await authFetch(`/api/templates/${encodeURIComponent(id)}`);
    if (!resp.ok) return null;
    const json = (await resp.json()) as { template: ProjectTemplate };
    return json.template;
  } catch {
    return null;
  }
}

export async function saveTemplate(input: {
  name: string;
  description?: string;
  sourceProjectId: string;
}): Promise<ProjectTemplate | null> {
  try {
    const resp = await authFetch('/api/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { template: ProjectTemplate };
    return json.template;
  } catch {
    return null;
  }
}

export async function deleteTemplate(id: string): Promise<boolean> {
  try {
    const resp = await authFetch(`/api/templates/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return resp.ok;
  } catch {
    return false;
  }
}

type ProjectPatch = Omit<Partial<Project>, 'pendingPrompt'> & {
  pendingPrompt?: Project['pendingPrompt'] | null;
};

export async function patchProject(
  id: string,
  patch: ProjectPatch,
): Promise<Project | null> {
  try {
    const resp = await authFetch(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { project: Project };
    return json.project;
  } catch {
    return null;
  }
}

export async function deleteProject(id: string): Promise<boolean> {
  try {
    const resp = await authFetch(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return resp.ok;
  } catch {
    return false;
  }
}

// ---------- conversations ----------

export async function listConversations(
  projectId: string,
): Promise<Conversation[]> {
  try {
    const resp = await authFetch(
      `/api/projects/${encodeURIComponent(projectId)}/conversations`,
    );
    if (!resp.ok) return [];
    const json = (await resp.json()) as { conversations: Conversation[] };
    return json.conversations ?? [];
  } catch {
    return [];
  }
}

export interface DraftInfo {
  draftIndex: number;
  conversationId: string;
  title?: string | null;
}

export async function listProjectDrafts(
  projectId: string,
): Promise<DraftInfo[]> {
  try {
    const resp = await authFetch(
      `/api/projects/${encodeURIComponent(projectId)}/drafts`,
    );
    if (!resp.ok) return [];
    const json = (await resp.json()) as { drafts: DraftInfo[] };
    return json.drafts ?? [];
  } catch {
    return [];
  }
}

export async function createConversation(
  projectId: string,
  title?: string,
): Promise<Conversation | null> {
  try {
    const resp = await authFetch(
      `/api/projects/${encodeURIComponent(projectId)}/conversations`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      },
    );
    if (!resp.ok) return null;
    const json = (await resp.json()) as { conversation: Conversation };
    return json.conversation;
  } catch {
    return null;
  }
}

export async function patchConversation(
  projectId: string,
  conversationId: string,
  patch: Partial<Conversation>,
): Promise<Conversation | null> {
  try {
    const resp = await authFetch(
      `/api/projects/${encodeURIComponent(projectId)}/conversations/${encodeURIComponent(conversationId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      },
    );
    if (!resp.ok) return null;
    const json = (await resp.json()) as { conversation: Conversation };
    return json.conversation;
  } catch {
    return null;
  }
}

export async function deleteConversation(
  projectId: string,
  conversationId: string,
): Promise<boolean> {
  try {
    const resp = await authFetch(
      `/api/projects/${encodeURIComponent(projectId)}/conversations/${encodeURIComponent(conversationId)}`,
      { method: 'DELETE' },
    );
    return resp.ok;
  } catch {
    return false;
  }
}

// ---------- messages ----------

export async function listMessages(
  projectId: string,
  conversationId: string,
): Promise<ChatMessage[]> {
  try {
    const resp = await authFetch(
      `/api/projects/${encodeURIComponent(projectId)}/conversations/${encodeURIComponent(conversationId)}/messages`,
    );
    if (!resp.ok) return [];
    const json = (await resp.json()) as { messages: ChatMessage[] };
    return json.messages ?? [];
  } catch {
    return [];
  }
}

export interface SaveMessageOptions {
  telemetryFinalized?: boolean;
}

export async function saveMessage(
  projectId: string,
  conversationId: string,
  message: ChatMessage,
  options: SaveMessageOptions = {},
): Promise<void> {
  try {
    const body = options.telemetryFinalized
      ? { ...message, telemetryFinalized: true }
      : message;
    await authFetch(
      `/api/projects/${encodeURIComponent(projectId)}/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(message.id)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    );
  } catch {
    // best-effort persistence — UI keeps the message in-memory either way
  }
}

// ---------- tabs ----------

export async function loadTabs(projectId: string): Promise<OpenTabsState> {
  try {
    const resp = await authFetch(
      `/api/projects/${encodeURIComponent(projectId)}/tabs`,
    );
    if (!resp.ok) return { tabs: [], active: null };
    return (await resp.json()) as OpenTabsState;
  } catch {
    return { tabs: [], active: null };
  }
}

export async function saveTabs(
  projectId: string,
  state: OpenTabsState,
): Promise<void> {
  try {
    await authFetch(`/api/projects/${encodeURIComponent(projectId)}/tabs`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
  } catch {
    // best-effort
  }
}

// ---------- project tags and folders ----------

export interface ProjectTag {
  id: string;
  projectId: string;
  tag: string;
  userId: string;
  createdAt: number;
}

export interface ProjectFolder {
  id: string;
  name: string;
  userId: string;
  parentId: string | null;
  createdAt: number;
}

export async function listAllTags(): Promise<string[]> {
  try {
    const resp = await authFetch('/api/projects/tags');
    if (!resp.ok) return [];
    const json = (await resp.json()) as { tags: string[] };
    return json.tags ?? [];
  } catch {
    return [];
  }
}

export async function addTagToProject(projectId: string, tag: string): Promise<ProjectTag | null> {
  try {
    const resp = await authFetch(`/api/projects/${encodeURIComponent(projectId)}/tags`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tag }),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { tag: ProjectTag };
    return json.tag;
  } catch {
    return null;
  }
}

export async function removeTagFromProject(projectId: string, tag: string): Promise<boolean> {
  try {
    const resp = await authFetch(
      `/api/projects/${encodeURIComponent(projectId)}/tags/${encodeURIComponent(tag)}`,
      { method: 'DELETE' },
    );
    if (!resp.ok) return false;
    return true;
  } catch {
    return false;
  }
}

export async function listFolders(): Promise<ProjectFolder[]> {
  try {
    const resp = await authFetch('/api/projects/folders');
    if (!resp.ok) return [];
    const json = (await resp.json()) as { folders: ProjectFolder[] };
    return json.folders ?? [];
  } catch {
    return [];
  }
}

export async function createFolder(name: string, parentId?: string | null): Promise<ProjectFolder | null> {
  try {
    const resp = await authFetch('/api/projects/folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, parentId }),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { folder: ProjectFolder };
    return json.folder;
  } catch {
    return null;
  }
}

export async function updateFolderName(id: string, name: string): Promise<ProjectFolder | null> {
  try {
    const resp = await authFetch(`/api/projects/folders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { folder: ProjectFolder };
    return json.folder;
  } catch {
    return null;
  }
}

export async function deleteFolder(id: string): Promise<boolean> {
  try {
    const resp = await authFetch(`/api/projects/folders/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!resp.ok) return false;
    return true;
  } catch {
    return false;
  }
}

export async function assignProjectToFolder(projectId: string, folderId: string): Promise<boolean> {
  try {
    const resp = await authFetch(
      `/api/projects/${encodeURIComponent(projectId)}/folders/${encodeURIComponent(folderId)}`,
      { method: 'POST' },
    );
    return resp.ok;
  } catch {
    return false;
  }
}

export async function unassignProjectFromFolder(projectId: string, folderId: string): Promise<boolean> {
  try {
    const resp = await authFetch(
      `/api/projects/${encodeURIComponent(projectId)}/folders/${encodeURIComponent(folderId)}`,
      { method: 'DELETE' },
    );
    return resp.ok;
  } catch {
    return false;
  }
}

export async function searchProjectsByQuery(query: string): Promise<Project[]> {
  try {
    const resp = await authFetch(`/api/projects/search?q=${encodeURIComponent(query)}`);
    if (!resp.ok) return [];
    const json = (await resp.json()) as { projects: Project[] };
    return json.projects ?? [];
  } catch {
    return [];
  }
}

export async function getProjectsInFolder(folderId: string): Promise<Project[]> {
  try {
    const resp = await authFetch(`/api/projects/folders/${encodeURIComponent(folderId)}/projects`);
    if (!resp.ok) return [];
    const json = (await resp.json()) as { projects: Project[] };
    return json.projects ?? [];
  } catch {
    return [];
  }
}

export async function getUnfiledProjects(): Promise<Project[]> {
  try {
    const resp = await authFetch('/api/projects/unfiled');
    if (!resp.ok) return [];
    const json = (await resp.json()) as { projects: Project[] };
    return json.projects ?? [];
  } catch {
    return [];
  }
}

export async function getProjectFolders(projectId: string): Promise<ProjectFolder[]> {
  try {
    const resp = await authFetch(`/api/projects/${encodeURIComponent(projectId)}/folders`);
    if (!resp.ok) return [];
    const json = (await resp.json()) as { folders: ProjectFolder[] };
    return json.folders ?? [];
  } catch {
    return [];
  }
}

// ---------- archive / restore ----------

export async function archiveProject(id: string): Promise<{ archived: boolean; deletedAt?: number }> {
  try {
    const resp = await authFetch(`/api/projects/${encodeURIComponent(id)}/archive-project`, {
      method: 'POST',
    });
    if (!resp.ok) return { archived: false };
    return (await resp.json()) as { archived: boolean; deletedAt: number };
  } catch {
    return { archived: false };
  }
}

export async function restoreProject(id: string): Promise<boolean> {
  try {
    const resp = await authFetch(`/api/projects/${encodeURIComponent(id)}/restore`, {
      method: 'PATCH',
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export async function permanentlyDeleteProject(id: string): Promise<boolean> {
  try {
    const resp = await authFetch(`/api/projects/${encodeURIComponent(id)}/permanent`, {
      method: 'DELETE',
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export async function listArchivedProjects(
  limit = 50,
  offset = 0,
): Promise<{ projects: Project[]; total: number }> {
  try {
    const resp = await authFetch(
      `/api/projects/archived?limit=${limit}&offset=${offset}`,
    );
    if (!resp.ok) return { projects: [], total: 0 };
    return (await resp.json()) as { projects: Project[]; total: number };
  } catch {
    return { projects: [], total: 0 };
  }
}

export async function emptyRecycleBin(): Promise<number> {
  try {
    const resp = await authFetch('/api/projects/recycle-bin/empty', {
      method: 'POST',
    });
    if (!resp.ok) return 0;
    const json = (await resp.json()) as { deletedCount: number };
    return json.deletedCount;
  } catch {
    return 0;
  }
}
