import fs from 'node:fs/promises';
import path from 'node:path';

export type ProjectTemplateFile = { name: string; content: string };

export type BuiltInProjectTemplate = {
  id: string;
  name: string;
  description?: string;
  files: ProjectTemplateFile[];
  createdAt: number;
  origin: 'builtin';
};

type RawTemplate = Omit<BuiltInProjectTemplate, 'origin'>;

function isSafeFileName(value: unknown): value is string {
  return typeof value === 'string'
    && value.length > 0
    && !value.includes('..')
    && !path.isAbsolute(value);
}

function normalize(raw: unknown): BuiltInProjectTemplate | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Partial<RawTemplate>;
  if (typeof value.id !== 'string' || !value.id.startsWith('builtin:')) return null;
  if (typeof value.name !== 'string' || !value.name.trim()) return null;
  if (!Array.isArray(value.files) || value.files.length === 0) return null;
  const files: ProjectTemplateFile[] = [];
  for (const file of value.files) {
    if (!file || !isSafeFileName(file.name) || typeof file.content !== 'string') return null;
    files.push({ name: file.name, content: file.content });
  }
  return {
    id: value.id,
    name: value.name.trim(),
    ...(typeof value.description === 'string' && value.description.trim()
      ? { description: value.description.trim() }
      : {}),
    files,
    createdAt: typeof value.createdAt === 'number' ? value.createdAt : 0,
    origin: 'builtin',
  };
}

export async function listBuiltInTemplates(dir: string): Promise<BuiltInProjectTemplate[]> {
  let names: string[];
  try {
    names = await fs.readdir(dir);
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
  const templates = await Promise.all(names
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map(async (name) => {
      try {
        return normalize(JSON.parse(await fs.readFile(path.join(dir, name), 'utf8')));
      } catch {
        return null;
      }
    }));
  return templates.filter((template): template is BuiltInProjectTemplate => template !== null);
}

export async function readBuiltInTemplate(
  dir: string,
  id: string,
): Promise<BuiltInProjectTemplate | null> {
  const templates = await listBuiltInTemplates(dir);
  return templates.find((template) => template.id === id) ?? null;
}
