// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Project } from '../../src/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/api/media', () => ({
  cancelImageTask: vi.fn(),
  generateVideo: vi.fn(),
  listImageTasks: vi.fn(),
  waitImageTask: vi.fn(),
}));

vi.mock('../../src/utils/uuid', () => ({ randomUUID: () => 'request-1' }));

import { generateVideo, listImageTasks } from '../../src/api/media';
import { VideoGenerationPane } from '../../src/components/VideoGenerationPane';
import { I18nProvider } from '../../src/i18n';

const mockedGenerateVideo = vi.mocked(generateVideo);
const mockedListImageTasks = vi.mocked(listImageTasks);

const videoProject: Project = {
  id: 'video-project',
  name: 'Video project',
  skillId: null,
  designSystemId: null,
  createdAt: 1,
  updatedAt: 1,
  metadata: {
    kind: 'video',
    videoModel: 'happyhorse-1.1-t2v',
    videoPrompt: 'A geometric paper sculpture unfolds',
    videoBetaContractVersion: 2,
    videoAspect: '16:9',
    videoLength: 5,
  },
};

describe('VideoGenerationPane', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedListImageTasks.mockResolvedValue([]);
  });

  afterEach(cleanup);

  it('uses frozen metadata and shows the 5 second $0.70 provider estimate and 51 point charge', async () => {
    mockedGenerateVideo.mockResolvedValue({ taskId: 'task-1', status: 'done', startedAt: 1 });
    render(<VideoGenerationPane project={videoProject} onGenerated={vi.fn()} />);

    expect(screen.getByText('$0.70 USD')).toBeTruthy();
    expect(screen.getByText('51 points')).toBeTruthy();
    expect(screen.getByDisplayValue('A geometric paper sculpture unfolds')).toHaveProperty('readOnly', true);

    fireEvent.click(screen.getByRole('button', { name: 'Generate video' }));
    await waitFor(() => {
      expect(mockedGenerateVideo).toHaveBeenCalledWith('video-project', {
        model: 'happyhorse-1.1-t2v',
        resolution: '720p',
        prompt: 'A geometric paper sculpture unfolds',
        aspect: '16:9',
        length: 5,
        clientRequestId: 'video:request-1',
      });
    });
  });

  it('renders a V3 Seedance project with a clearly marked maximum reservation', () => {
    const seedanceProject: Project = {
      ...videoProject,
      metadata: {
        kind: 'video',
        videoModel: 'doubao-seedance-2.0',
        videoBetaContractVersion: 3,
        videoPrompt: 'A geometric paper sculpture unfolds',
        videoAspect: '16:9',
        videoLength: 15,
      },
    };
    render(<VideoGenerationPane project={seedanceProject} onGenerated={vi.fn()} />);

    expect(screen.getByText('doubao-seedance-2.0')).toBeTruthy();
    expect(screen.getByText('¥46.00 CNY max')).toBeTruthy();
    expect(screen.getByText('460 points')).toBeTruthy();
    expect(screen.getByText(/实际 token/)).toBeTruthy();
  });

  it('keeps an uncertain request key for a safe retry and opens MP4 files from the real succeeded API status', async () => {
    const onGenerated = vi.fn();
    mockedGenerateVideo.mockRejectedValue(new Error('Network interrupted'));
    render(<VideoGenerationPane project={videoProject} onGenerated={onGenerated} />);

    fireEvent.click(screen.getByRole('button', { name: 'Generate video' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Video generation failed. Please retry later.'));
    fireEvent.click(screen.getByRole('button', { name: 'Generate video' }));
    await waitFor(() => expect(mockedGenerateVideo).toHaveBeenCalledTimes(2));
    expect(mockedGenerateVideo.mock.calls[0]![1].clientRequestId)
      .toBe(mockedGenerateVideo.mock.calls[1]![1].clientRequestId);

    mockedListImageTasks.mockResolvedValueOnce([{
      taskId: 'task-1', status: 'succeeded' as never, startedAt: 1, file: { name: 'generated-video-task-1.mp4', mime: 'video/mp4' },
    }]);
    render(<VideoGenerationPane project={videoProject} onGenerated={onGenerated} />);
    await waitFor(() => expect(onGenerated).toHaveBeenCalledWith('generated-video-task-1.mp4'));
  });

  it('localizes the visible workspace and known provider errors under zh-CN', async () => {
    mockedListImageTasks.mockResolvedValue([{
      taskId: 'task-1',
      status: 'failed',
      startedAt: 1,
      error: {
        code: 'VIDEO_PROVIDER_NOT_CONFIGURED',
        message: 'Video generation is unavailable because the HappyHorse / Jinsha provider is not configured.',
      },
    }]);

    render(
      <I18nProvider initial="zh-CN">
        <VideoGenerationPane project={videoProject} onGenerated={vi.fn()} />
      </I18nProvider>,
    );

    expect(await screen.findByText('视频 / 直接生成')).toBeTruthy();
    expect(screen.getByText('已冻结的提示词')).toBeTruthy();
    expect(screen.getByRole('button', { name: '重新尝试生成视频' })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('无法生成视频：HappyHorse / Jinsha 服务商尚未配置。');
  });
});
