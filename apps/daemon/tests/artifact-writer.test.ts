import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createFilesystemArtifactWriter } from '../src/ai/artifacts/artifact-writer.js';
import { lintArtifact } from '../src/lint-artifact.js';

describe('createFilesystemArtifactWriter', () => {
  let artifactsDir = '';

  beforeEach(() => {
    artifactsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'artifact-writer-'));
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-07T08:09:10.111Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    fs.rmSync(artifactsDir, { recursive: true, force: true });
  });

  it('writes index.html using the existing stamp, slug, url, and lint rules', () => {
    const html = '<div style="background: linear-gradient(90deg, #6366f1, #ec4899)">Hi</div>';
    const writer = createFilesystemArtifactWriter({ artifactsDir });

    const result = writer.write({
      identifier: ' My_Artifact!!! Demo ',
      title: 'Ignored Title',
      html,
    });

    const basename = '2026-07-07-08-09-10-my-artifact-demo';
    const file = path.join(artifactsDir, basename, 'index.html');

    expect(result).toEqual({
      path: file,
      url: `/artifacts/${basename}/index.html`,
      lint: lintArtifact(html),
    });
    expect(path.basename(path.dirname(result.path))).toBe(basename);
    expect(fs.readFileSync(result.path, 'utf8')).toBe(html);
    expect(result.lint.some((finding) => finding.id === 'purple-gradient')).toBe(true);
  });

  it('falls back from an empty identifier to title before slugging', () => {
    const html = '<main><h1>Title fallback</h1></main>';
    const writer = createFilesystemArtifactWriter({ artifactsDir });

    const result = writer.write({
      identifier: '',
      title: 'Title Fallback',
      html,
    });

    expect(path.basename(path.dirname(result.path))).toBe(
      '2026-07-07-08-09-10-title-fallback',
    );
    expect(result.url).toBe('/artifacts/2026-07-07-08-09-10-title-fallback/index.html');
    expect(fs.readFileSync(result.path, 'utf8')).toBe(html);
  });
});
