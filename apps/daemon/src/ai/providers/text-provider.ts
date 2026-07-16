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
  signal?: AbortSignal;
}

export interface AiTextProvider { generateText(input: AiTextGenerationInput): Promise<string>; }

export function createAiTextProvider(config: AiTextConfig): AiTextProvider {
  return {
    async generateText(input) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), input.timeoutMs ?? 90000);
      const abortFromCaller = () => controller.abort(input.signal?.reason);
      input.signal?.addEventListener('abort', abortFromCaller, { once: true });
      if (input.signal?.aborted) abortFromCaller();
      try {
        const request = buildProviderRequest({ ...input, config });
        const response = await fetch(request.url, {
          method: 'POST', headers: request.headers, body: JSON.stringify(request.body), redirect: 'error', signal: controller.signal,
        });
        const text = await response.text();
        let data: unknown = null;
        try { data = text ? JSON.parse(text) : null; } catch { data = null; }
        if (!response.ok) throw new AiTextError(`AI upstream returned ${response.status}`, response.status, response.status === 429 || response.status >= 500);
        const extracted = request.extractText(data);
        if (!extracted.trim()) throw new AiTextError('AI upstream returned an empty response', 502, true);
        return extracted;
      } catch (error: unknown) {
        if ((error as { name?: string })?.name === 'AbortError') {
          if (input.signal?.aborted) throw new AiTextError('AI request cancelled', 499, false);
          throw new AiTextError('AI request timed out', 504, true);
        }
        if (error instanceof AiTextError) throw error;
        throw new AiTextError('AI request failed', 502, true);
      } finally {
        clearTimeout(timer);
        input.signal?.removeEventListener('abort', abortFromCaller);
      }
    },
  };
}

export async function generateAiText(input: AiTextGenerationInput & { config: AiTextConfig }): Promise<string> {
  const { config, ...generationInput } = input;
  return createAiTextProvider(config).generateText(generationInput);
}

function buildProviderRequest(input: AiTextGenerationInput & { config: AiTextConfig }) {
  const { provider, baseUrl, apiKey, model } = input.config;
  validateExternalBaseUrl(baseUrl);
  const maxTokens = input.maxTokens ?? 6000;
  const temperature = input.temperature ?? 0.45;
  if (provider === 'anthropic') return {
    url: appendVersionedApiPath(baseUrl, '/messages'),
    headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: { model, max_tokens: maxTokens, temperature, system: input.systemPrompt, messages: [{ role: 'user', content: input.userPrompt }], stream: false },
    extractText: extractAnthropicText,
  };
  if (provider === 'google') return {
    url: `${baseUrl.replace(/\/+$/, '')}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    body: { systemInstruction: { parts: [{ text: input.systemPrompt }] }, contents: [{ role: 'user', parts: [{ text: input.userPrompt }] }], generationConfig: { maxOutputTokens: maxTokens, temperature } },
    extractText: extractGeminiText,
  };
  if (provider === 'ollama') return {
    url: `${baseUrl.replace(/\/+$/, '').replace(/\/api\/?$/, '')}/api/chat`,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: { model, messages: [{ role: 'system', content: input.systemPrompt }, { role: 'user', content: input.userPrompt }], stream: false, options: { temperature } },
    extractText: extractOllamaText,
  };
  if (provider === 'azure') {
    const url = new URL(baseUrl); const basePath = url.pathname.replace(/\/+$/, '');
    const versioned = /\/openai\/v\d+(?:$|\/)/.test(basePath);
    url.pathname = versioned ? `${basePath}/chat/completions` : `${basePath}/openai/deployments/${encodeURIComponent(model)}/chat/completions`;
    if (!versioned) url.searchParams.set('api-version', '2024-10-21');
    return { url: url.toString(), headers: { 'content-type': 'application/json', 'api-key': apiKey }, body: { ...(versioned ? { model } : {}), messages: [{ role: 'system', content: input.systemPrompt }, { role: 'user', content: input.userPrompt }], max_tokens: maxTokens, temperature, stream: false }, extractText: extractOpenAiText };
  }
  return {
    url: appendVersionedApiPath(baseUrl, '/chat/completions'), headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: { model, messages: [{ role: 'system', content: input.systemPrompt }, { role: 'user', content: input.userPrompt }], max_tokens: maxTokens, temperature, stream: false, response_format: { type: 'json_object' } }, extractText: extractOpenAiText,
  };
}

function appendVersionedApiPath(baseUrl: string, path: string): string {
  const url = new URL(baseUrl); const trimmed = url.pathname.replace(/\/+$/, '');
  url.pathname = /\/v\d+(\/|$)/.test(trimmed) ? `${trimmed}${path}` : `${trimmed}/v1${path}`;
  return url.toString();
}

function validateExternalBaseUrl(baseUrl: string): void {
  let url: URL;
  try { url = new URL(baseUrl); } catch { throw new AiTextError('Invalid AI base URL', 400, false); }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new AiTextError('Invalid AI base URL', 400, false);
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || isForbiddenIpLiteral(host)) throw new AiTextError('Forbidden AI base URL', 403, false);
}

function isForbiddenIpLiteral(host: string): boolean {
  const bareHost = host.replace(/^\[|\]$/g, '');
  if (isForbiddenIpv4(bareHost)) return true;

  const hextets = parseIpv6Hextets(bareHost);
  if (!hextets) return false;
  const isIpv4Mapped = hextets.slice(0, 5).every((part) => part === 0) && hextets[5] === 0xffff;
  if (isIpv4Mapped) return true;
  const isUnspecified = hextets.every((part) => part === 0);
  const isLoopback = hextets.slice(0, 7).every((part) => part === 0) && hextets[7] === 1;
  const first = hextets[0]!;
  return isUnspecified || isLoopback || (first & 0xffc0) === 0xfe80 || (first & 0xfe00) === 0xfc00;
}

function isForbiddenIpv4(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4 || parts.some((part) => !/^\d+$/.test(part))) return false;
  const octets = parts.map(Number);
  if (octets.some((part) => part > 255)) return false;
  const [first, second] = octets;
  return first === 0 || first === 10 || first === 127 || (first === 169 && second === 254) || (first === 192 && second === 168) || (first === 172 && second >= 16 && second <= 31);
}

function parseIpv6Hextets(host: string): number[] | null {
  if (!host.includes(':') || host.split('::').length > 2) return null;
  const [left, right] = host.split('::');
  const parseSide = (side: string | undefined): number[] | null => {
    if (!side) return [];
    const parts = side.split(':');
    if (parts.some((part) => !/^[0-9a-f]{1,4}$/i.test(part))) return null;
    return parts.map((part) => Number.parseInt(part, 16));
  };
  const leftParts = parseSide(left);
  const rightParts = parseSide(right);
  if (!leftParts || !rightParts) return null;
  if (host.includes('::')) {
    const missing = 8 - leftParts.length - rightParts.length;
    return missing >= 1 ? [...leftParts, ...Array<number>(missing).fill(0), ...rightParts] : null;
  }
  return leftParts.length === 8 ? leftParts : null;
}

function extractOpenAiText(data: unknown): string { const first = (data as { choices?: Array<{ message?: { content?: unknown }; text?: unknown }> })?.choices?.[0]; return typeof first?.message?.content === 'string' ? first.message.content : typeof first?.text === 'string' ? first.text : ''; }
function extractAnthropicText(data: unknown): string { const content = (data as { content?: unknown })?.content; return Array.isArray(content) ? content.map((part) => typeof (part as { text?: unknown })?.text === 'string' ? (part as { text: string }).text : '').join('') : ''; }
function extractGeminiText(data: unknown): string { const parts = (data as { candidates?: Array<{ content?: { parts?: unknown } }> })?.candidates?.[0]?.content?.parts; return Array.isArray(parts) ? parts.map((part) => typeof (part as { text?: unknown })?.text === 'string' ? (part as { text: string }).text : '').join('') : ''; }
function extractOllamaText(data: unknown): string { const content = (data as { message?: { content?: unknown } })?.message?.content; return typeof content === 'string' ? content : ''; }
