import path from 'node:path';

import {
  deleteProjectFile as projectDeleteProjectFile,
  listFiles as projectListFiles,
  writeProjectFile as projectWriteProjectFile,
  type ProjectFileMetadata,
} from '../../projects.js';

export interface PptArtifactDelivery {
  baseFileName: string;
  pptxBuffer: Buffer;
  previewHtml: string;
}

export interface PptSavedArtifacts {
  pptxFile: ProjectFileLike;
  previewFile: ProjectFileLike;
}

export interface PptArtifactStore {
  writeDeck: (input: PptArtifactWriteInput) => Promise<PptSavedArtifacts>;
  cleanup: (input: PptArtifactCleanupInput) => Promise<void>;
}

export interface PptArtifactWriteInput {
  projectId: string;
  metadata?: ProjectFileMetadata | null;
  delivery: PptArtifactDelivery;
}

export interface PptArtifactCleanupInput {
  projectId: string;
  metadata?: ProjectFileMetadata | null;
  names: Array<string | null | undefined>;
}

export interface ProjectFileLike {
  name: string;
  path?: string;
  size?: number;
  mtime?: number;
  kind?: string;
  mime?: string;
  artifactKind?: unknown;
  artifactManifest?: unknown;
}

interface PptArtifactStoreDeps {
  projectsRoot: string;
  listFiles?: typeof projectListFiles;
  writeProjectFile?: typeof projectWriteProjectFile;
  deleteProjectFile?: typeof projectDeleteProjectFile;
}

export function createPptArtifactStore(deps: PptArtifactStoreDeps): PptArtifactStore {
  const {
    projectsRoot,
    listFiles = projectListFiles,
    writeProjectFile = projectWriteProjectFile,
    deleteProjectFile = projectDeleteProjectFile,
  } = deps;

  return {
    async writeDeck({ projectId, metadata, delivery }) {
      let savedPptxName: string | null = null;
      try {
        const existingFiles = await listFiles(projectsRoot, projectId, { metadata });
        const existingNames = new Set(existingFiles.map((file) => file.name));
        const pptxName = uniqueProjectFileName(`${delivery.baseFileName}.pptx`, existingNames);
        existingNames.add(pptxName);
        const previewName = uniqueProjectFileName(
          `${delivery.baseFileName}-preview.html`,
          existingNames,
        );

        const pptxFile = await writeProjectFile(
          projectsRoot,
          projectId,
          pptxName,
          delivery.pptxBuffer,
          {},
          metadata,
        ) as ProjectFileLike;
        savedPptxName = pptxFile.name;
        const previewFile = await writeProjectFile(
          projectsRoot,
          projectId,
          previewName,
          Buffer.from(delivery.previewHtml, 'utf8'),
          {},
          metadata,
        ) as ProjectFileLike;

        return { pptxFile, previewFile };
      } catch (err) {
        if (savedPptxName) {
          await deleteProjectFile(projectsRoot, projectId, savedPptxName, metadata).catch(() => {});
        }
        throw err;
      }
    },

    async cleanup({ projectId, metadata, names }) {
      for (const name of names) {
        if (name) {
          await deleteProjectFile(projectsRoot, projectId, name, metadata).catch(() => {});
        }
      }
    },
  };
}

export function uniqueProjectFileName(desiredName: string, existingNames: Set<string>): string {
  const ext = path.extname(desiredName);
  const stem = (ext ? desiredName.slice(0, -ext.length) : desiredName) || 'artifact';
  let candidate = desiredName;
  let index = 2;
  while (existingNames.has(candidate)) {
    candidate = `${stem}-${index}${ext}`;
    index += 1;
  }
  return candidate;
}
