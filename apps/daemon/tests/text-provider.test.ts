import { afterEach, describe, expect, it, vi } from 'vitest';

import { AiTextError, createAiTextProvider, generateAiText } from '../src/ai/providers/text-provider.js';

type FetchInput = Parameters<typeof fetch>[0];
type FetchInit = Parameters<typeof fetch>[1];
type FetchCall = [FetchInput, NonNullable<FetchInit>];

const baseInput = {
  systemPrompt: 'Return JSON only.',
  userPrompt: 'Plan a short deck.',
};

describe('text provider', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('propagates caller cancellation to fetch without reporting a provider timeout', async () => {
    const fetchMock = vi.fn((_url: unknown, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true });
    }));
    vi.stubGlobal('fetch', fetchMock);
    const controller = new AbortController();
    const pending = generateAiText({
      ...baseInput,
      config: { provider: 'openai', baseUrl: 'https://api.openai.test', apiKey: 'test-key', model: 'gpt-test' },
      timeoutMs: 600_000,
      signal: controller.signal,
    });
    controller.abort('CANCELLED');
    await expect(pending).rejects.toMatchObject({ status: 499, message: 'AI request cancelled', retryable: false });
  });

  it('extracts OpenAI JSON text from a successful response', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      choices: [{ message: { content: '{"slides":[{"title":"Intro"}]}' } }],
    }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const text = await generateAiText({
      ...baseInput,
      config: {
        provider: 'openai',
        baseUrl: 'https://api.openai.test',
        apiKey: 'test-key',
        model: 'gpt-test',
      },
      maxTokens: 1234,
      temperature: 0.25,
      timeoutMs: 1000,
    });

    expect(text).toBe('{"slides":[{"title":"Intro"}]}');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchCall(fetchMock);
    expect(url).toBe('https://api.openai.test/v1/chat/completions');
    expect(init).toMatchObject({
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer test-key',
      },
      redirect: 'error',
    });
    expect(JSON.parse(String(init?.body))).toMatchObject({
      model: 'gpt-test',
      max_tokens: 1234,
      temperature: 0.25,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'Return JSON only.' },
        { role: 'user', content: 'Plan a short deck.' },
      ],
      stream: false,
    });
  });

  it('generates text through the injectable provider port', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      choices: [{ message: { content: '{"slides":[{"title":"Provider"}]}' } }],
    }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const provider = createAiTextProvider({
      provider: 'openai',
      baseUrl: 'https://api.openai.test/v1',
      apiKey: 'test-key',
      model: 'gpt-test',
    });

    const text = await provider.generateText({
      ...baseInput,
      maxTokens: 4321,
      temperature: 0.15,
      timeoutMs: 1000,
    });

    expect(text).toBe('{"slides":[{"title":"Provider"}]}');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchCall(fetchMock);
    expect(url).toBe('https://api.openai.test/v1/chat/completions');
    expect(init).toMatchObject({
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer test-key',
      },
      redirect: 'error',
    });
    expect(JSON.parse(String(init?.body))).toMatchObject({
      model: 'gpt-test',
      max_tokens: 4321,
      temperature: 0.15,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'Return JSON only.' },
        { role: 'user', content: 'Plan a short deck.' },
      ],
      stream: false,
    });
  });

  it('throws retryable AiTextError for Anthropic non-200 responses', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      error: { message: 'upstream unavailable' },
    }), { status: 503 })));

    await expect(generateAiText({
      ...baseInput,
      config: {
        provider: 'anthropic',
        baseUrl: 'https://api.anthropic.test',
        apiKey: 'test-key',
        model: 'claude-test',
      },
      timeoutMs: 1000,
    })).rejects.toMatchObject({
      name: 'AiTextError',
      message: 'AI upstream returned 503',
      status: 503,
      retryable: true,
    });
  });

  it('blocks invalid protocol baseUrl before fetch', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    let caught: unknown;
    try {
      await generateAiText({
        ...baseInput,
        config: {
          provider: 'openai',
          baseUrl: 'file:///tmp/provider',
          apiKey: 'test-key',
          model: 'gpt-test',
        },
        timeoutMs: 1000,
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AiTextError);
    expect(caught).toMatchObject({
      message: 'Invalid AI base URL',
      status: 400,
      retryable: false,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('blocks private baseUrl before fetch', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(generateAiText({
      ...baseInput,
      config: {
        provider: 'openai',
        baseUrl: 'http://192.168.1.10/v1',
        apiKey: 'test-key',
        model: 'gpt-test',
      },
      timeoutMs: 1000,
    })).rejects.toMatchObject({
      name: 'AiTextError',
      message: 'Forbidden AI base URL',
      status: 403,
      retryable: false,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    'http://169.254.10.20/v1',
    'http://[::1]/v1',
    'http://[::]/v1',
    'http://[fe80::1]/v1',
    'http://[fd12:3456::1]/v1',
    'http://[::ffff:169.254.10.20]/v1',
    'http://[::ffff:8.8.8.8]/v1',
  ])('blocks forbidden IP literal %s before fetch', async (baseUrl) => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(generateAiText({
      ...baseInput,
      config: {
        provider: 'openai',
        baseUrl,
        apiKey: 'test-key',
        model: 'gpt-test',
      },
      timeoutMs: 1000,
    })).rejects.toMatchObject({
      message: 'Forbidden AI base URL',
      status: 403,
      retryable: false,
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('continues to allow a public HTTPS IPv4 baseUrl', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      choices: [{ message: { content: '{"slides":[]}' } }],
    }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(generateAiText({
      ...baseInput,
      config: {
        provider: 'openai',
        baseUrl: 'https://8.8.8.8/v1',
        apiKey: 'test-key',
        model: 'gpt-test',
      },
      timeoutMs: 1000,
    })).resolves.toBe('{"slides":[]}');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchCall(fetchMock)[0]).toBe('https://8.8.8.8/v1/chat/completions');
  });
});

function fetchCall(fetchMock: { mock: { calls: unknown[] } }, index = 0): FetchCall {
  const call = fetchMock.mock.calls[index];
  expect(call).toBeDefined();
  return call as FetchCall;
}
