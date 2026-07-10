import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  renderCwdHint,
  renderExistingFilesBlock,
  renderLinkedDirsHint,
  renderProjectAttachmentHint,
  resolveLinkedDirsForChat,
  resolveSafeChatImages,
  resolveSafeProjectAttachments,
} from '../src/ai/chat/prompt-helpers.js';

const tempRoots: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempRoots.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempRoots.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  vi.restoreAllMocks();
});

describe('chat prompt context helpers', () => {
  it('keeps only existing images inside the upload directory', () => {
    const uploadDir = makeTempDir('chat-upload-');
    const nestedDir = path.join(uploadDir, 'nested');
    fs.mkdirSync(nestedDir);
    const safeImage = path.join(nestedDir, 'one.png');
    const missingImage = path.join(nestedDir, 'missing.png');
    fs.writeFileSync(safeImage, 'image');

    const siblingDir = `${uploadDir}-sibling`;
    tempRoots.push(siblingDir);
    fs.mkdirSync(siblingDir);
    const escapedImage = path.join(siblingDir, 'two.png');
    fs.writeFileSync(escapedImage, 'image');

    expect(
      resolveSafeChatImages({
        imagePaths: [safeImage, missingImage, escapedImage, uploadDir],
        uploadDir,
      }),
    ).toEqual([safeImage]);
  });

  it('keeps only existing project attachments inside cwd and allows cwd itself', () => {
    const cwd = makeTempDir('chat-project-');
    fs.mkdirSync(path.join(cwd, 'assets'));
    fs.writeFileSync(path.join(cwd, 'index.html'), '<html></html>');
    fs.writeFileSync(path.join(cwd, 'assets', 'app.js'), 'console.log(1);');
    const outside = path.join(path.dirname(cwd), `${path.basename(cwd)}-outside.txt`);
    fs.writeFileSync(outside, 'outside');

    expect(
      resolveSafeProjectAttachments({
        cwd,
        attachments: [
          'index.html',
          'assets/app.js',
          '.',
          '',
          42,
          '../outside.txt',
          outside,
          'missing.txt',
        ],
      }),
    ).toEqual(['index.html', 'assets/app.js', '.']);

    fs.rmSync(outside, { force: true });
  });

  it('returns no project attachments when cwd is absent and catches path resolution errors', () => {
    expect(
      resolveSafeProjectAttachments({
        cwd: null,
        attachments: ['index.html'],
      }),
    ).toEqual([]);

    expect(
      resolveSafeProjectAttachments({
        cwd: 'project',
        attachments: ['index.html'],
        pathModule: {
          sep: path.sep,
          resolve: () => {
            throw new Error('bad path');
          },
        },
      }),
    ).toEqual([]);
  });

  it('renders the current project file list and empty-folder prompt', () => {
    expect(
      renderExistingFilesBlock([
        { name: 'index.html' },
        { name: 'assets/app.js' },
      ]),
    ).toBe(
      '\nFiles already in this folder (do NOT overwrite unless the user asks; pick a fresh, descriptive name for new artifacts):\n- index.html\n- assets/app.js',
    );

    expect(renderExistingFilesBlock([])).toBe(
      '\nThis folder is empty. Choose a clear, descriptive filename for whatever you create.',
    );
  });

  it('renders cwd, linked directory, and project attachment hints', () => {
    const filesListBlock = renderExistingFilesBlock([{ name: 'index.html' }]);

    expect(renderCwdHint({ cwd: '/project/demo', filesListBlock })).toBe(
      '\n\nYour working directory: /project/demo\nWrite project files relative to it (e.g. `index.html`, `assets/x.png`). The user can browse those files in real time.\nFiles already in this folder (do NOT overwrite unless the user asks; pick a fresh, descriptive name for new artifacts):\n- index.html',
    );
    expect(renderCwdHint({ cwd: null, filesListBlock })).toBe('');

    expect(renderLinkedDirsHint(['/repo/a', '/repo/b'])).toBe(
      '\n\nLinked code folders (read-only reference code the user wants you to see):\n- `/repo/a`\n- `/repo/b`',
    );
    expect(renderLinkedDirsHint([])).toBe('');

    expect(renderProjectAttachmentHint(['index.html', 'assets/app.js'])).toBe(
      '\n\nAttached project files: `index.html`, `assets/app.js`',
    );
    expect(renderProjectAttachmentHint([])).toBe('');
  });

  it('resolves linked dirs only from validated project metadata', () => {
    const validateLinkedDirs = vi.fn(() => ({ dirs: ['/repo/a', '/repo/b'] }));

    expect(
      resolveLinkedDirsForChat(
        { metadata: { linkedDirs: ['/repo/a', '/repo/b'] } },
        validateLinkedDirs,
      ),
    ).toEqual(['/repo/a', '/repo/b']);
    expect(validateLinkedDirs).toHaveBeenCalledWith(['/repo/a', '/repo/b']);

    validateLinkedDirs.mockClear();
    expect(resolveLinkedDirsForChat({ metadata: {} }, validateLinkedDirs)).toEqual([]);
    expect(resolveLinkedDirsForChat(null, validateLinkedDirs)).toEqual([]);
    expect(validateLinkedDirs).not.toHaveBeenCalled();
  });
});
