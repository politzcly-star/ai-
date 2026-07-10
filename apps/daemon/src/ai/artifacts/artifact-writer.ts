import fs from 'node:fs';
import path from 'node:path';

import { lintArtifact, type LintFinding } from '../../lint-artifact.js';

export interface ArtifactWriterInput {
  identifier?: unknown;
  title?: unknown;
  html: string;
}

export interface ArtifactWriterResult {
  path: string;
  url: string;
  lint: LintFinding[];
}

export interface ArtifactWriter {
  write(input: ArtifactWriterInput): ArtifactWriterResult;
}

export interface FilesystemArtifactWriterDeps {
  artifactsDir: string;
}

export function createFilesystemArtifactWriter(
  deps: FilesystemArtifactWriterDeps,
): ArtifactWriter {
  const { artifactsDir } = deps;

  return {
    write({ identifier, title, html }) {
      const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
      const slug = sanitizeSlug(identifier || title || 'artifact');
      const dir = path.join(artifactsDir, `${stamp}-${slug}`);
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, 'index.html');
      fs.writeFileSync(file, html, 'utf8');
      const findings = lintArtifact(html);

      return {
        path: file,
        url: `/artifacts/${path.basename(dir)}/index.html`,
        lint: findings,
      };
    },
  };
}

function sanitizeSlug(text: unknown): string {
  return String(text)
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}
