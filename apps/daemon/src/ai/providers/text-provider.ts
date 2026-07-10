export interface AiTextConfig {
  provider: 'openai' | 'anthropic' | 'azure' | 'google' | 'ollama';
  baseUrl: string;
  apiKey: string;
  model: string;
}

export class AiTextError extends Error {
  status: number;
  retryable: boolean;

  constructor(message: string, status = 500, retryable = false) {
    super(message);
    this.name = 'AiTextError';
    this.status = status;
    this.retryable = retryable;
  }
}

export interface AiTextGenerationInput {
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

export interface AiTextProvider {
  generateText(input: AiTextGenerationInput): Promise<string>;
}

export function createAiTextProvider(config: AiTextConfig): AiTextProvider {
  return {
    async generateText(input: AiTextGenerationInput): Promise<string> {
      const timeoutMs = input.timeoutMs ?? 90000;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const request = buildProviderRequest({ ...input, config });
        const response = await fetch(request.url, {
          method: 'POST',
          headers: request.headers,
          body: JSON.stringify(request.body),
          redirect: 'error',
          signal: controller.signal,
        });
        const text = await response.text();
        let data: unknown = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch {
          data = null;
        }
        if (!response.ok) {
          throw new AiTextError(`AI upstream returned ${response.status}`, response.status, response.status === 429 || response.status >= 500);
        }
        const extracted = request.extractText(data);
        if (!extracted.trim()) {
          throw new AiTextError('AI upstream returned an empty response', 502, true);
        }
        return extracted;
      } catch (error: any) {
        if (error?.name === 'AbortError') {
          throw new AiTextError('AI request timed out', 504, true);
        }
        if (error instanceof AiTextError) throw error;
        throw new AiTextError('AI request failed', 502, true);
      } finally {
        clearTimeout(timer);
      }
    }
  };
}

export async function generateAiText(input: AiTextGenerationInput & {
  config: AiTextConfig;
}): Promise<string> {
  const { config, ...generationInput } = input;
  return createAiTextProvider(config).generateText(generationInput);
}

function buildProviderRequest(input: {
  config: AiTextConfig;
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
}) {
  const { provider, baseUrl, apiKey, model } = input.config;
  validateExternalBaseUrl(baseUrl);
  const maxTokens = input.maxTokens ?? 6000;
  const temperature = input.temperature ?? 0.45;

  if (provider === 'anthropic') {
    return {
      url: appendVersionedApiPath(baseUrl, '/messages'),
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: {
        model,
        max_tokens: maxTokens,
        temperature,
        system: input.systemPrompt,
        messages: [{ role: 'user', content: input.userPrompt }],
        stream: false,
      },
      extractText: extractAnthropicText,
    };
  }

  if (provider === 'google') {
    const trimmedBase = baseUrl.replace(/\/+$/, '');
    return {
      url: `${trimmedBase}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: {
        systemInstruction: { parts: [{ text: input.systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: input.userPrompt }] }],
        generationConfig: { maxOutputTokens: maxTokens, temperature },
      },
      extractText: extractGeminiText,
    };
  }

  if (provider === 'ollama') {
    const trimmedBase = baseUrl.replace(/\/+$/, '').replace(/\/api\/?$/, '');
    return {
      url: `${trimmedBase}/api/chat`,
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      body: {
        model,
        messages: [
          { role: 'system', content: input.systemPrompt },
          { role: 'user', content: input.userPrompt },
        ],
        stream: false,
        options: { temperature },
      },
      extractText: extractOllamaText,
    };
  }

  if (provider === 'azure') {
    const url = new URL(baseUrl);
    const basePath = url.pathname.replace(/\/+$/, '');
    const usesVersionedOpenAIPath = /\/openai\/v\d+(?:$|\/)/.test(basePath);
    url.pathname = usesVersionedOpenAIPath
      ? `${basePath}/chat/completions`
      : `${basePath}/openai/deployments/${encodeURIComponent(model)}/chat/completions`;
    if (!usesVersionedOpenAIPath) url.searchParams.set('api-version', '2024-10-21');
    return {
      url: url.toString(),
      headers: {
        'content-type': 'application/json',
        'api-key': apiKey,
      },
      body: {
        ...(usesVersionedOpenAIPath ? { model } : {}),
        messages: [
          { role: 'system', content: input.systemPrompt },
          { role: 'user', content: input.userPrompt },
        ],
        max_tokens: maxTokens,
        temperature,
        stream: false,
      },
      extractText: extractOpenAiText,
    };
  }

  return {
    url: appendVersionedApiPath(baseUrl, '/chat/completions'),
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${apiKey}`,
    },
    body: {
      model,
      messages: [
        { role: 'system', content: input.systemPrompt },
        { role: 'user', content: input.userPrompt },
      ],
      max_tokens: maxTokens,
      temperature,
      stream: false,
      response_format: { type: 'json_object' },
    },
    extractText: extractOpenAiText,
  };
}

function appendVersionedApiPath(baseUrl: string, path: string): string {
  const url = new URL(baseUrl);
  const trimmed = url.pathname.replace(/\/+$/, '');
  url.pathname = /\/v\d+(\/|$)/.test(trimmed) ? `${trimmed}${path}` : `${trimmed}/v1${path}`;
  return url.toString();
}

function validateExternalBaseUrl(baseUrl: string): void {
  const url = new URL(baseUrl);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new AiTextError('Invalid AI base URL', 400, false);
  }
  const host = url.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local')
  ) {
    throw new AiTextError('Forbidden AI base URL', 403, false);
  }
  if (/^(10|127)\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) {
    throw new AiTextError('Forbidden AI base URL', 403, false);
  }
}

function extractOpenAiText(data: unknown): string {
  const choices = (data as { choices?: unknown })?.choices;
  if (!Array.isArray(choices) || choices.length === 0) return '';
  const first = choices[0] as { message?: { content?: unknown }; text?: unknown };
  if (typeof first?.message?.content === 'string') return first.message.content;
  if (typeof first?.text === 'string') return first.text;
  return '';
}

function extractAnthropicText(data: unknown): string {
  const content = (data as { content?: unknown })?.content;
  if (!Array.isArray(content)) return '';
  return content
    .map((part) => (part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string' ? (part as { text: string }).text : ''))
    .join('');
}

function extractGeminiText(data: unknown): string {
  const candidates = (data as { candidates?: unknown })?.candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return '';
  const parts = (candidates[0] as { content?: { parts?: unknown } })?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts.map((part) => (typeof (part as { text?: unknown })?.text === 'string' ? (part as { text: string }).text : '')).join('');
}

function extractOllamaText(data: unknown): string {
  const message = (data as { message?: { content?: unknown } })?.message;
  return typeof message?.content === 'string' ? message.content : '';
}
