// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ExportButton } from '../../src/components/ExportButton';
import { exportProjectAsImage } from '../../src/runtime/exports';

vi.mock('../../src/runtime/exports', () => ({
  exportProjectAsImage: vi.fn(),
}));

vi.mock('../../src/state/lowPointsBus', () => ({
  notifyLowPoints: vi.fn(),
}));

const exportProjectAsImageMock = vi.mocked(exportProjectAsImage);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('ExportButton', () => {
  it('disables image export when the project has no HTML entry', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ files: [] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    render(<ExportButton projectId="empty-project" />);

    const button = await screen.findByRole('button', {
      name: '请先生成设计文件后再导出',
    });
    expect((button as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(button);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/projects/empty-project/files');
    });
    expect(exportProjectAsImageMock).not.toHaveBeenCalled();
  });

  it('keeps image export available when the project has an HTML file', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              files: [
                {
                  kind: 'html',
                  mime: 'text/html',
                  mtime: 1,
                  name: 'portfolio-home.html',
                  path: 'files/portfolio-home.html',
                  size: 10,
                  type: 'file',
                },
              ],
            }),
            { status: 200 },
          ),
      ),
    );
    exportProjectAsImageMock.mockResolvedValue('success');

    render(<ExportButton projectId="html-project" />);

    const button = await screen.findByRole('button', { name: /Export Image/i });
    await waitFor(() => {
      expect((button as HTMLButtonElement).disabled).toBe(false);
    });

    fireEvent.click(button);

    await waitFor(() => {
      expect(exportProjectAsImageMock).toHaveBeenCalledWith({
        format: 'png',
        projectId: 'html-project',
        scale: 1,
      });
    });
  });
});
