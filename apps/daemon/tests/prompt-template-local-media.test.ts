import { describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listPromptTemplates } from '../src/prompt-templates.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const catalogDir = path.join(repoRoot, 'prompt-templates');
const mediaDir = path.join(repoRoot, 'assets', 'prompt-templates');

describe('migrated prompt-template media', () => {
  it('uses same-origin paths for every preview asset shipped in the local manifest', async () => {
    const templates = await listPromptTemplates(catalogDir);
    const manifest = JSON.parse(await fs.readFile(path.join(mediaDir, 'manifest.json'), 'utf8')) as {
      assets: Array<{ path: string }>;
    };
    const expectedUrls = new Set(
      manifest.assets.map((asset) => `/template-media/prompt-templates/${asset.path}`),
    );
    const actualUrls = templates.flatMap((template) => [
      template.previewImageUrl,
      template.previewVideoUrl,
    ].filter((url): url is string => typeof url === 'string'));

    expect(actualUrls.filter((url) => expectedUrls.has(url))).toHaveLength(manifest.assets.length);
    await Promise.all(manifest.assets.map(async ({ path: relative }) => {
      const stat = await fs.stat(path.join(mediaDir, relative));
      expect(stat.isFile()).toBe(true);
    }));
  });
});
