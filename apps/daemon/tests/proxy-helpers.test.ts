import { describe, expect, it } from 'vitest';

import {
  appendVersionedApiPath,
  extractGeminiBlockMessage,
  extractGeminiText,
  extractOpenAIText,
  extractStreamErrorMessage,
  publicProxyErrorMessage,
} from '../src/ai/proxy/provider-utils.js';
import { collectSseFrame } from '../src/ai/proxy/stream.js';

describe('proxy helper utilities', () => {
  it('collects SSE event names, multi-line data payloads, and parsed JSON', () => {
    expect(collectSseFrame('event: completion\r\ndata: {"choices":[\r\ndata: {"text":"hi"}]}\r\n')).toEqual({
      event: 'completion',
      payload: '{"choices":[\n{"text":"hi"}]}',
      data: { choices: [{ text: 'hi' }] },
    });

    expect(collectSseFrame('data: [DONE]')).toEqual({
      event: 'message',
      payload: '[DONE]',
      data: null,
    });
  });

  it('appends API paths while preserving versioned base paths', () => {
    expect(appendVersionedApiPath('https://api.openai.com', '/chat/completions')).toBe(
      'https://api.openai.com/v1/chat/completions',
    );
    expect(appendVersionedApiPath('https://api.deepinfra.com/v1/openai/', '/chat/completions')).toBe(
      'https://api.deepinfra.com/v1/openai/chat/completions',
    );
    expect(appendVersionedApiPath('https://api.deepseek.com/anthropic', '/messages')).toBe(
      'https://api.deepseek.com/anthropic/v1/messages',
    );
  });

  it('extracts provider text and stream error messages', () => {
    expect(extractOpenAIText({ choices: [{ delta: { content: 'hello' } }] })).toBe('hello');
    expect(extractOpenAIText({ choices: [{ text: 'legacy text' }] })).toBe('legacy text');
    expect(extractGeminiText({ candidates: [{ content: { parts: [{ text: 'a' }, { text: 'b' }] } }] })).toBe('ab');
    expect(extractStreamErrorMessage({ error: { message: 'provider says no' } })).toBe('provider says no');
    expect(extractStreamErrorMessage({ error: { code: 'bad_request' } })).toBe('{"code":"bad_request"}');
  });

  it('reports Gemini block reasons and masks public proxy errors', () => {
    expect(extractGeminiBlockMessage({
      promptFeedback: {
        blockReason: 'SAFETY',
        blockReasonMessage: 'policy block',
      },
    })).toBe('Gemini blocked the prompt (SAFETY) — policy block.');

    expect(extractGeminiBlockMessage({
      candidates: [{ finishReason: 'RECITATION', finishMessage: 'citation issue' }],
    })).toBe('Gemini stopped the response (RECITATION) — citation issue.');

    expect(publicProxyErrorMessage('upstream leaked implementation detail', 'INTERNAL_ERROR')).toBe(
      'AI 服务暂时无法完成请求，本次调用已结束，请稍后重试。',
    );
    expect(publicProxyErrorMessage('429 too many requests', 'RATE_LIMITED')).toBe(
      'AI 服务请求过于频繁，请稍后再试。',
    );
    expect(publicProxyErrorMessage('Authentication required', 'UNAUTHORIZED')).toBe(
      '请先登录后再使用 AI 功能',
    );
  });
});
