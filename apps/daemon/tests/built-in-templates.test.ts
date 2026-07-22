import { describe, expect, it } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listBuiltInTemplates, readBuiltInTemplate } from '../src/built-in-templates.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const startersDir = path.join(repoRoot, 'templates', 'project-starters');

describe('built-in project templates', () => {
  it('ships a non-empty read-only starter catalog', async () => {
    const templates = await listBuiltInTemplates(startersDir);

    expect(templates.map((template) => template.id)).toEqual([
      'builtin:brand-landing-page',
      'builtin:product-feature-page',
      'builtin:project-status-board',
    ]);
    expect(templates.every((template) => template.origin === 'builtin')).toBe(true);
    expect(templates.every((template) => template.files.some((file) => file.name === 'index.html'))).toBe(true);
  });

  it('only resolves catalog entries by their stable built-in id', async () => {
    await expect(readBuiltInTemplate(startersDir, 'builtin:brand-landing-page'))
      .resolves.toMatchObject({ name: '品牌产品落地页', origin: 'builtin' });
    await expect(readBuiltInTemplate(startersDir, 'user:brand-landing-page')).resolves.toBeNull();
  });
});
