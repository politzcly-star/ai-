import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/api/auth', () => ({ authFetch: vi.fn() }));

import { authFetch } from '../../src/api/auth';
import { cancelImageTask, generateImage, generateVideo, listImageTasks, waitImageTask } from '../../src/api/media';

const mockedAuthFetch = vi.mocked(authFetch);

describe('image media API', () => {
  beforeEach(() => vi.clearAllMocks());

  it('always sends the dedicated image surface, model, aspect, and idempotency key', async () => {
    mockedAuthFetch.mockResolvedValue(new Response(JSON.stringify({ taskId: 'task_1', status: 'running' }), { status: 202 }));

    await generateImage('project / 1', {
      prompt: 'Blue geometric launch visual',
      aspect: '16:9',
      sizeTier: '4K',
      clientRequestId: 'image:req-1',
    });

    expect(mockedAuthFetch).toHaveBeenCalledWith('/api/projects/project%20%2F%201/media/generate', expect.objectContaining({ method: 'POST' }));
    expect(JSON.parse(String(mockedAuthFetch.mock.calls[0]![1]!.body))).toEqual({
      surface: 'image',
      model: 'gpt-image-2',
      prompt: 'Blue geometric launch visual',
      aspect: '16:9',
      sizeTier: '4K',
      clientRequestId: 'image:req-1',
    });
  });

  it('sends only the selected Route B video contract fields', async () => {
    mockedAuthFetch.mockResolvedValue(new Response(JSON.stringify({ taskId: 'video_1', status: 'queued' }), { status: 202 }));

    await generateVideo('project / 1', {
      model: 'happyhorse-1.1-t2v',
      resolution: '720p',
      prompt: 'A geometric paper sculpture unfolds',
      aspect: '16:9',
      length: 5,
      clientRequestId: 'video:req-1',
    });

    expect(JSON.parse(String(mockedAuthFetch.mock.calls[0]![1]!.body))).toEqual({
      surface: 'video',
      model: 'happyhorse-1.1-t2v',
      resolution: '720p',
      prompt: 'A geometric paper sculpture unfolds',
      aspect: '16:9',
      length: 5,
      clientRequestId: 'video:req-1',
    });
  });

  it('restores tasks and uses authenticated wait/cancel endpoints', async () => {
    mockedAuthFetch
      .mockResolvedValueOnce(new Response(JSON.stringify({ tasks: [{ taskId: 'task_1', status: 'running' }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ taskId: 'task_1', status: 'done' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ taskId: 'task_1', status: 'failed' }), { status: 202 }));

    await expect(listImageTasks('p1')).resolves.toEqual([{ taskId: 'task_1', status: 'running' }]);
    await waitImageTask('task_1', 3);
    await cancelImageTask('task_1');

    expect(mockedAuthFetch).toHaveBeenNthCalledWith(1, '/api/projects/p1/media/tasks?includeDone=1', undefined);
    expect(JSON.parse(String(mockedAuthFetch.mock.calls[1]![1]!.body))).toEqual({ since: 3, timeoutMs: 25_000 });
    expect(mockedAuthFetch).toHaveBeenNthCalledWith(3, '/api/media/tasks/task_1/cancel', { method: 'POST' });
  });

  it('preserves protected server error details, including machine-readable codes', async () => {
    mockedAuthFetch.mockResolvedValue(new Response(JSON.stringify({ error: {
      code: 'VIDEO_PROVIDER_NOT_CONFIGURED',
      message: 'Image generation pricing is not configured.',
    } }), { status: 503 }));

    await expect(generateImage('p1', { prompt: 'x', aspect: '1:1', sizeTier: '1K', clientRequestId: 'image:req-1' }))
      .rejects.toMatchObject({
        message: 'Image generation pricing is not configured.',
        code: 'VIDEO_PROVIDER_NOT_CONFIGURED',
        status: 503,
      });
  });
});
