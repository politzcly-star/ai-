import type { Express, Response } from 'express';
import { getAuthContext } from '../../auth-routes.js';
import { getAiConfig, type SqliteDb } from '../../db.js';
import { validateBaseUrl } from '../../connectionTest.js';
import {
  createProxyBillingPort,
  PROXY_INSUFFICIENT_POINTS_MESSAGE,
} from '../billing/proxy-billing.js';
import {
  appendVersionedApiPath,
  extractGeminiBlockMessage,
  extractGeminiText,
  extractOpenAIText,
  extractStreamErrorMessage,
  proxyErrorCode,
  publicProxyErrorMessage,
} from '../proxy/provider-utils.js';
import { streamUpstreamNdjson, streamUpstreamSse } from '../proxy/stream.js';

const STREAM_INTERRUPTED_MESSAGE =
  'AI \u670d\u52a1\u8fde\u63a5\u4e2d\u65ad\uff0c\u672c\u6b21\u8c03\u7528\u672a\u5b8c\u6210\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002';

type ApiErrorCode = string;
type ProxyStreamMessage = {
  role: string;
  content: string;
};
type ProxyStreamRequest = {
  systemPrompt?: string;
  messages?: ProxyStreamMessage[];
  maxTokens?: number;
  apiVersion?: string;
};

type ProxySseResponse = {
  send(event: string, data: unknown, id?: string | number | null): boolean;
  end(): void;
};

type CreateSseResponse = (res: Response) => ProxySseResponse;

type SendApiError = (
  res: Response,
  status: number,
  code: ApiErrorCode,
  message: string,
  init?: Record<string, unknown>,
) => Response;

export interface RegisterProxyRoutesDeps {
  db: SqliteDb;
  createSseResponse: CreateSseResponse;
  sendApiError: SendApiError;
}

type ProxyErrorInit = Record<string, unknown> & {
  code?: string;
  retryable?: boolean;
};

const redactAuthTokens = (text: string): string =>
  text.replace(/Bearer [A-Za-z0-9_\-.+/=]+/g, 'Bearer [REDACTED]');

const validateExternalApiBaseUrl = (baseUrl: string) => {
  return validateBaseUrl(baseUrl);
};

function errorMessage(err: unknown): string {
  return (err as Error)?.message;
}

function sendProxyError(
  sse: ProxySseResponse,
  message: unknown,
  init: ProxyErrorInit = {},
): void {
  const publicMessage = publicProxyErrorMessage(message, init.code);
  sse.send('error', {
    message: publicMessage,
    error: {
      code: init.code || 'UPSTREAM_UNAVAILABLE',
      message: publicMessage,
      ...(init.retryable === undefined ? {} : { retryable: init.retryable }),
    },
  });
}

export function registerProxyRoutes(
  app: Express,
  deps: RegisterProxyRoutesDeps,
): void {
  const { db, createSseResponse, sendApiError } = deps;
  const billing = createProxyBillingPort({ db });

  app.get('/api/proxy/config', (req, res) => {
    const auth = getAuthContext(req);
    if (!auth) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const cfg = getAiConfig(db);
    if (!cfg || !cfg.enabled) {
      res.json({ enabled: false });
      return;
    }
    res.json({
      enabled: true,
      provider: cfg.provider,
      model: cfg.model,
    });
  });

  app.post('/api/proxy/anthropic/stream', async (req, res) => {
    const resolved = billing.preflight(getAuthContext(req)?.userId);
    if (resolved.ok === false) {
      res.status(resolved.status).json(resolved.body);
      return;
    }
    const { userId, costPerCall } = resolved;
    const consumed = billing.consumeForCall(
      userId,
      costPerCall,
      'AI design (anthropic)',
    );
    if (!consumed.ok) {
      return sendApiError(res, 402, 'INSUFFICIENT_POINTS', PROXY_INSUFFICIENT_POINTS_MESSAGE);
    }

    const proxyBody = (req.body || {}) as Partial<ProxyStreamRequest>;
    const { systemPrompt, messages, maxTokens } = proxyBody;
    const baseUrl = resolved.baseUrl;
    const apiKey = resolved.apiKey;
    const model = resolved.model;

    const validated = validateExternalApiBaseUrl(baseUrl);
    if (validated.error) {
      billing.refundIfConsumed(userId, costPerCall, consumed, 'invalid_base_url');
      return sendApiError(
        res,
        validated.forbidden ? 403 : 400,
        validated.forbidden ? 'FORBIDDEN' : 'BAD_REQUEST',
        validated.error,
      );
    }

    const url = appendVersionedApiPath(baseUrl, '/messages');
    console.log(
      `[proxy:anthropic] ${req.method} ${validated.parsed.hostname} model=${model}`,
    );

    const payload: Record<string, unknown> = {
      model,
      max_tokens:
        typeof maxTokens === 'number' && maxTokens > 0 ? maxTokens : 8192,
      messages: Array.isArray(messages) ? messages : [],
      stream: true,
    };
    if (typeof systemPrompt === 'string' && systemPrompt) {
      payload.system = systemPrompt;
    }

    const sse = createSseResponse(res);
    sse.send('start', { model });

    let refunded = false;
    const doRefund = (reason: string) => {
      if (refunded) return;
      refunded = true;
      billing.refundIfConsumed(userId, costPerCall, consumed, reason);
    };

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify(payload),
        redirect: 'error',
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(
          `[proxy:anthropic] upstream error: ${response.status} ${redactAuthTokens(errorText)}`,
        );
        doRefund('upstream_non_2xx');
        sendProxyError(sse, `Upstream error: ${response.status}`, {
          code: proxyErrorCode(response.status),
          details: errorText,
          retryable: response.status === 429 || response.status >= 500,
        });
        return sse.end();
      }

      let ended = false;
      await streamUpstreamSse(response as any, ({ event, data }) => {
        if (!data) return false;
        if (event === 'error' || data.type === 'error') {
          const message = data.error?.message || data.message || 'Anthropic upstream error';
          sendProxyError(sse, message, { details: data });
          ended = true;
          return true;
        }
        if (event === 'content_block_delta' && typeof data.delta?.text === 'string') {
          sse.send('delta', { delta: data.delta.text });
        }
        if (event === 'message_stop') {
          sse.send('end', {});
          ended = true;
          return true;
        }
        return false;
      });
      if (!ended) {
        doRefund('sse_stream_aborted');
        sendProxyError(sse, STREAM_INTERRUPTED_MESSAGE, {
          code: 'UPSTREAM_UNAVAILABLE',
          retryable: true,
        });
      }
      sse.end();
    } catch (err) {
      console.error(`[proxy:anthropic] internal error: ${errorMessage(err)}`);
      doRefund('upstream_error');
      sendProxyError(sse, errorMessage(err), { code: 'INTERNAL_ERROR' });
      sse.end();
    }
  });

  app.post('/api/proxy/openai/stream', async (req, res) => {
    const resolved = billing.preflight(getAuthContext(req)?.userId);
    if (resolved.ok === false) {
      res.status(resolved.status).json(resolved.body);
      return;
    }
    const { userId, costPerCall } = resolved;
    const consumed = billing.consumeForCall(
      userId,
      costPerCall,
      'AI design (openai)',
    );
    if (!consumed.ok) {
      return sendApiError(res, 402, 'INSUFFICIENT_POINTS', PROXY_INSUFFICIENT_POINTS_MESSAGE);
    }

    const proxyBody = (req.body || {}) as Partial<ProxyStreamRequest>;
    const { systemPrompt, messages, maxTokens } = proxyBody;
    const baseUrl = resolved.baseUrl;
    const apiKey = resolved.apiKey;
    const model = resolved.model;

    const validated = validateExternalApiBaseUrl(baseUrl);
    if (validated.error) {
      billing.refundIfConsumed(userId, costPerCall, consumed, 'invalid_base_url');
      return sendApiError(
        res,
        validated.forbidden ? 403 : 400,
        validated.forbidden ? 'FORBIDDEN' : 'BAD_REQUEST',
        validated.error,
      );
    }

    const url = appendVersionedApiPath(baseUrl, '/chat/completions');
    console.log(
      `[proxy:openai] ${req.method} ${validated.parsed.hostname} model=${model}`,
    );

    const payloadMessages = Array.isArray(messages) ? [...messages] : [];
    if (typeof systemPrompt === 'string' && systemPrompt) {
      payloadMessages.unshift({ role: 'system', content: systemPrompt });
    }

    const payload = {
      model,
      messages: payloadMessages,
      max_tokens:
        typeof maxTokens === 'number' && maxTokens > 0 ? maxTokens : 8192,
      stream: true,
    };

    const sse = createSseResponse(res);
    sse.send('start', { model });
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
        redirect: 'error',
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(
          `[proxy:openai] upstream error: ${response.status} ${redactAuthTokens(errorText)}`,
        );
        sendProxyError(sse, `Upstream error: ${response.status}`, {
          code: proxyErrorCode(response.status),
          details: errorText,
          retryable: response.status === 429 || response.status >= 500,
        });
        billing.refundIfConsumed(userId, costPerCall, consumed, 'upstream_non_2xx');
        return sse.end();
      }

      let ended = false;
      await streamUpstreamSse(response as any, ({ payload, data }) => {
        if (payload === '[DONE]') {
          sse.send('end', {});
          ended = true;
          return true;
        }
        if (!data) return false;
        const streamError = extractStreamErrorMessage(data);
        if (streamError) {
          sendProxyError(sse, `Provider error: ${streamError}`, { details: data });
          ended = true;
          return true;
        }
        const delta = extractOpenAIText(data);
        if (delta) sse.send('delta', { delta });
        return false;
      });
      if (!ended) {
        billing.refundIfConsumed(userId, costPerCall, consumed, 'sse_stream_aborted');
        sendProxyError(sse, STREAM_INTERRUPTED_MESSAGE, {
          code: 'UPSTREAM_UNAVAILABLE',
          retryable: true,
        });
      }
      sse.end();
    } catch (err) {
      console.error(`[proxy:openai] internal error: ${errorMessage(err)}`);
      billing.refundIfConsumed(userId, costPerCall, consumed, 'upstream_error');
      sendProxyError(sse, errorMessage(err), { code: 'INTERNAL_ERROR' });
      sse.end();
    }
  });

  app.post('/api/proxy/azure/stream', async (req, res) => {
    const resolved = billing.preflight(getAuthContext(req)?.userId);
    if (resolved.ok === false) {
      res.status(resolved.status).json(resolved.body);
      return;
    }
    const { userId, costPerCall } = resolved;
    const consumed = billing.consumeForCall(
      userId,
      costPerCall,
      'AI design (azure)',
    );
    if (!consumed.ok) {
      return sendApiError(res, 402, 'INSUFFICIENT_POINTS', PROXY_INSUFFICIENT_POINTS_MESSAGE);
    }

    const proxyBody = (req.body || {}) as Partial<ProxyStreamRequest>;
    const { systemPrompt, messages, maxTokens, apiVersion } = proxyBody;
    const baseUrl = resolved.baseUrl;
    const apiKey = resolved.apiKey;
    const model = resolved.model;

    const validated = validateExternalApiBaseUrl(baseUrl);
    if (validated.error) {
      billing.refundIfConsumed(userId, costPerCall, consumed, 'invalid_base_url');
      return sendApiError(
        res,
        validated.forbidden ? 403 : 400,
        validated.forbidden ? 'FORBIDDEN' : 'BAD_REQUEST',
        validated.error,
      );
    }

    const url = new URL(baseUrl);
    const basePath = url.pathname.replace(/\/+$/, '');
    const usesVersionedOpenAIPath = /\/openai\/v\d+(?:$|\/)/.test(basePath);
    const version =
      typeof apiVersion === 'string' && apiVersion.trim()
        ? apiVersion.trim()
        : usesVersionedOpenAIPath
          ? ''
          : '2024-10-21';
    url.pathname = usesVersionedOpenAIPath
      ? `${basePath}/chat/completions`
      : `${basePath}/openai/deployments/${encodeURIComponent(model)}/chat/completions`;
    if (usesVersionedOpenAIPath && !version) {
      url.searchParams.delete('api-version');
    }
    if (version) {
      url.searchParams.set('api-version', version);
    }
    console.log(
      `[proxy:azure] ${req.method} ${validated.parsed.hostname} deployment=${model} api-version=${version || 'omitted'}`,
    );

    const payloadMessages = Array.isArray(messages) ? [...messages] : [];
    if (typeof systemPrompt === 'string' && systemPrompt) {
      payloadMessages.unshift({ role: 'system', content: systemPrompt });
    }

    const payload = {
      ...(usesVersionedOpenAIPath ? { model } : {}),
      messages: payloadMessages,
      max_tokens:
        typeof maxTokens === 'number' && maxTokens > 0 ? maxTokens : 8192,
      stream: true,
    };

    const sse = createSseResponse(res);
    sse.send('start', { model });
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': apiKey,
        },
        body: JSON.stringify(payload),
        redirect: 'error',
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(
          `[proxy:azure] upstream error: ${response.status} ${redactAuthTokens(errorText)}`,
        );
        sendProxyError(sse, `Upstream error: ${response.status}`, {
          code: proxyErrorCode(response.status),
          details: errorText,
          retryable: response.status === 429 || response.status >= 500,
        });
        billing.refundIfConsumed(userId, costPerCall, consumed, 'upstream_non_2xx');
        return sse.end();
      }

      let ended = false;
      await streamUpstreamSse(response as any, ({ payload: ssePayload, data }) => {
        if (ssePayload === '[DONE]') {
          sse.send('end', {});
          ended = true;
          return true;
        }
        if (!data) return false;
        const streamError = extractStreamErrorMessage(data);
        if (streamError) {
          sendProxyError(sse, `Azure error: ${streamError}`, { details: data });
          ended = true;
          return true;
        }
        const delta = extractOpenAIText(data);
        if (delta) sse.send('delta', { delta });
        return false;
      });
      if (!ended) {
        billing.refundIfConsumed(userId, costPerCall, consumed, 'sse_stream_aborted');
        sendProxyError(sse, STREAM_INTERRUPTED_MESSAGE, {
          code: 'UPSTREAM_UNAVAILABLE',
          retryable: true,
        });
      }
      sse.end();
    } catch (err) {
      console.error(`[proxy:azure] internal error: ${errorMessage(err)}`);
      billing.refundIfConsumed(userId, costPerCall, consumed, 'upstream_error');
      sendProxyError(sse, errorMessage(err), { code: 'INTERNAL_ERROR' });
      sse.end();
    }
  });

  app.post('/api/proxy/google/stream', async (req, res) => {
    const resolved = billing.preflight(getAuthContext(req)?.userId);
    if (resolved.ok === false) {
      res.status(resolved.status).json(resolved.body);
      return;
    }
    const { userId, costPerCall } = resolved;
    const consumed = billing.consumeForCall(
      userId,
      costPerCall,
      'AI design (google)',
    );
    if (!consumed.ok) {
      return sendApiError(res, 402, 'INSUFFICIENT_POINTS', PROXY_INSUFFICIENT_POINTS_MESSAGE);
    }

    const proxyBody = (req.body || {}) as Partial<ProxyStreamRequest>;
    const { systemPrompt, messages, maxTokens } = proxyBody;
    const apiKey = resolved.apiKey;
    const model = resolved.model;
    const baseUrl = resolved.baseUrl;

    const validated = validateExternalApiBaseUrl(baseUrl);
    if (validated.error) {
      billing.refundIfConsumed(userId, costPerCall, consumed, 'invalid_base_url');
      return sendApiError(
        res,
        validated.forbidden ? 403 : 400,
        validated.forbidden ? 'FORBIDDEN' : 'BAD_REQUEST',
        validated.error,
      );
    }

    const clean = baseUrl.replace(/\/+$/, '');
    const url = `${clean}/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
    console.log(
      `[proxy:google] ${req.method} ${validated.parsed.hostname} model=${model}`,
    );

    const contents = (Array.isArray(messages) ? messages : []).map((message) => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.content }],
    }));
    const payload: Record<string, unknown> = {
      contents,
      generationConfig: {
        maxOutputTokens:
          typeof maxTokens === 'number' && maxTokens > 0 ? maxTokens : 8192,
      },
    };
    if (typeof systemPrompt === 'string' && systemPrompt) {
      payload.systemInstruction = { parts: [{ text: systemPrompt }] };
    }

    const sse = createSseResponse(res);
    sse.send('start', { model });
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
        redirect: 'error',
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(
          `[proxy:google] upstream error: ${response.status} ${redactAuthTokens(errorText)}`,
        );
        sendProxyError(sse, `Upstream error: ${response.status}`, {
          code: proxyErrorCode(response.status),
          details: errorText,
          retryable: response.status === 429 || response.status >= 500,
        });
        billing.refundIfConsumed(userId, costPerCall, consumed, 'upstream_non_2xx');
        return sse.end();
      }

      let ended = false;
      await streamUpstreamSse(response as any, ({ data }) => {
        if (!data) return false;
        const streamError = extractStreamErrorMessage(data);
        if (streamError) {
          sendProxyError(sse, `Gemini error: ${streamError}`, { details: data });
          ended = true;
          return true;
        }
        const delta = extractGeminiText(data);
        if (delta) sse.send('delta', { delta });
        const blockMessage = extractGeminiBlockMessage(data);
        if (blockMessage) {
          sendProxyError(sse, blockMessage, { details: data });
          ended = true;
          return true;
        }
        return false;
      });
      if (!ended) {
        billing.refundIfConsumed(userId, costPerCall, consumed, 'sse_stream_aborted');
        sendProxyError(sse, STREAM_INTERRUPTED_MESSAGE, {
          code: 'UPSTREAM_UNAVAILABLE',
          retryable: true,
        });
      }
      sse.end();
    } catch (err) {
      console.error(`[proxy:google] internal error: ${errorMessage(err)}`);
      billing.refundIfConsumed(userId, costPerCall, consumed, 'upstream_error');
      sendProxyError(sse, errorMessage(err), { code: 'INTERNAL_ERROR' });
      sse.end();
    }
  });

  app.post('/api/proxy/ollama/stream', async (req, res) => {
    const resolved = billing.preflight(getAuthContext(req)?.userId);
    if (resolved.ok === false) {
      res.status(resolved.status).json(resolved.body);
      return;
    }
    const { userId, costPerCall } = resolved;
    const consumed = billing.consumeForCall(
      userId,
      costPerCall,
      'AI design (ollama)',
    );
    if (!consumed.ok) {
      return sendApiError(res, 402, 'INSUFFICIENT_POINTS', PROXY_INSUFFICIENT_POINTS_MESSAGE);
    }

    const proxyBody = (req.body || {}) as Partial<ProxyStreamRequest>;
    const { systemPrompt, messages, maxTokens } = proxyBody;
    const apiKey = resolved.apiKey;
    const model = resolved.model;
    const baseUrl = resolved.baseUrl;

    const validated = validateExternalApiBaseUrl(baseUrl);
    if (validated.error) {
      billing.refundIfConsumed(userId, costPerCall, consumed, 'invalid_base_url');
      return sendApiError(
        res,
        validated.forbidden ? 403 : 400,
        validated.forbidden ? 'FORBIDDEN' : 'BAD_REQUEST',
        validated.error,
      );
    }

    const clean = baseUrl.replace(/\/+$/, '').replace(/\/api\/?$/, '');
    const url = `${clean}/api/chat`;
    console.log(
      `[proxy:ollama] ${req.method} ${validated.parsed.hostname} model=${model}`,
    );

    const payloadMessages = Array.isArray(messages) ? [...messages] : [];
    if (typeof systemPrompt === 'string' && systemPrompt) {
      payloadMessages.unshift({ role: 'system', content: systemPrompt });
    }

    const payload: Record<string, unknown> = {
      model,
      messages: payloadMessages,
      stream: true,
    };
    if (typeof maxTokens === 'number' && maxTokens > 0) {
      payload.options = { num_predict: maxTokens };
    }

    const sse = createSseResponse(res);
    sse.send('start', { model });
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(
          `[proxy:ollama] upstream error: ${response.status} ${redactAuthTokens(errorText)}`,
        );
        sendProxyError(sse, `Upstream error: ${response.status}`, {
          code: proxyErrorCode(response.status),
          details: errorText,
          retryable: response.status === 429 || response.status >= 500,
        });
        billing.refundIfConsumed(userId, costPerCall, consumed, 'upstream_non_2xx');
        return sse.end();
      }

      let ended = false;
      await streamUpstreamNdjson(response as any, ({ data }) => {
        if (!data) return false;
        if (data.done) {
          sse.send('end', {});
          ended = true;
          return true;
        }
        const content = data.message?.content;
        if (typeof content === 'string' && content) {
          sse.send('delta', { delta: content });
        }
        return false;
      });
      if (!ended) {
        billing.refundIfConsumed(userId, costPerCall, consumed, 'sse_stream_aborted');
        sendProxyError(sse, STREAM_INTERRUPTED_MESSAGE, {
          code: 'UPSTREAM_UNAVAILABLE',
          retryable: true,
        });
      }
      sse.end();
    } catch (err) {
      console.error(`[proxy:ollama] internal error: ${errorMessage(err)}`);
      billing.refundIfConsumed(userId, costPerCall, consumed, 'upstream_error');
      sendProxyError(sse, errorMessage(err), { code: 'INTERNAL_ERROR' });
      sse.end();
    }
  });
}
