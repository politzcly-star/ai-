import { randomUUID } from 'node:crypto';

import {
  createArtifactVersion,
  deleteArtifactVersionForProjectArtifact,
  getArtifactVersion,
  listArtifactVersions,
  type ArtifactVersion,
  type SqliteDb,
} from '../../db.js';
import { parsePptRevisionSnapshot, type PptRevisionSnapshot } from '../ppt/revision.js';

export interface PptStoredRevision {
  id: string;
  versionNumber: number;
  createdAt: number;
  snapshot: PptRevisionSnapshot;
}

export interface PptRevisionStore {
  createArtifactId: () => string;
  create: (input: { projectId: string; artifactId: string; userId: string; snapshot: PptRevisionSnapshot }) => PptStoredRevision;
  get: (input: { projectId: string; artifactId: string; revisionId: string }) => PptStoredRevision | null;
  list: (input: { projectId: string; artifactId: string }) => PptStoredRevision[];
  listArtifacts: (input: { projectId: string }) => Array<{ artifactId: string; revision: PptStoredRevision }>;
  delete: (input: { projectId: string; artifactId: string; revisionId: string }) => boolean;
}

export function createPptRevisionStore({ db }: { db: SqliteDb }): PptRevisionStore {
  return {
    createArtifactId: () => `ppt_${randomUUID().replace(/-/g, '').slice(0, 16)}`,
    create(input) {
      const snapshot = parsePptRevisionSnapshot(input.snapshot);
      if (!snapshot || snapshot.artifactId !== input.artifactId) throw new Error('PPT revision snapshot does not match artifact');
      const version = createArtifactVersion(db, {
        projectId: input.projectId,
        artifactId: input.artifactId,
        snapshotJson: JSON.stringify(snapshot),
        source: 'manual-edit',
        createdBy: input.userId,
      });
      return toStoredRevision(version, input.projectId, input.artifactId);
    },
    get(input) {
      const version = getArtifactVersion(db, input.revisionId);
      if (!version || version.projectId !== input.projectId || version.artifactId !== input.artifactId) return null;
      return toStoredRevision(version, input.projectId, input.artifactId);
    },
    list(input) {
      return listArtifactVersions(db, input.artifactId)
        .filter((version) => version.projectId === input.projectId)
        .map((version) => toStoredRevision(version, input.projectId, input.artifactId));
    },
    listArtifacts(input) {
      const rows = db.prepare(`SELECT artifact_id AS artifactId, MAX(version_number) AS versionNumber
        FROM artifact_versions WHERE project_id = ? GROUP BY artifact_id ORDER BY MAX(created_at) DESC`).all(input.projectId) as Array<{ artifactId: string; versionNumber: number }>;
      return rows.flatMap(({ artifactId }) => {
        const revision = listArtifactVersions(db, artifactId)
          .filter((candidate) => candidate.projectId === input.projectId)
          .map((candidate) => toValidStoredRevision(candidate, input.projectId, artifactId))
          .find((candidate): candidate is PptStoredRevision => candidate !== null);
        return revision ? [{ artifactId, revision }] : [];
      });
    },
    delete(input) {
      return deleteArtifactVersionForProjectArtifact(db, {
        id: input.revisionId,
        projectId: input.projectId,
        artifactId: input.artifactId,
      });
    },
  };
}

function toValidStoredRevision(version: ArtifactVersion, projectId: string, artifactId: string): PptStoredRevision | null {
  try {
    return toStoredRevision(version, projectId, artifactId);
  } catch {
    return null;
  }
}

function toStoredRevision(version: ArtifactVersion, projectId: string, artifactId: string): PptStoredRevision {
  const snapshot = parsePptRevisionSnapshot(JSON.parse(version.snapshotJson));
  if (!snapshot || snapshot.artifactId !== artifactId || version.projectId !== projectId || version.artifactId !== artifactId) {
    throw new Error('Stored PPT revision snapshot is invalid');
  }
  return { id: version.id, versionNumber: version.versionNumber, createdAt: version.createdAt, snapshot };
}
