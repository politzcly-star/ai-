export function proxyErrorCode(status: number): string {
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 429) return 'RATE_LIMITED';
  return 'UPSTREAM_UNAVAILABLE';
}

export function publicProxyErrorMessage(message: unknown, code?: string): string {
  const text = String(message || '');
  if (code === 'INSUFFICIENT_POINTS' || /积分不足|insufficient (points|credits|quota)/i.test(text)) {
    return '积分不足，请充值后再试';
  }
  if (code === 'UNAUTHORIZED' || /authentication required|unauthorized/i.test(text)) {
    return '请先登录后再使用 AI 功能';
  }
  if (code === 'RATE_LIMITED' || /rate.?limit|429|too many requests/i.test(text)) {
    return 'AI 服务请求过于频繁，请稍后再试。';
  }
  if (/连接中断|未完成/.test(text)) return text;
  return 'AI 服务暂时无法完成请求，本次调用已结束，请稍后重试。';
}

export function appendVersionedApiPath(baseUrl: string, path: string): string {
  const url = new URL(baseUrl);
  // `URL.pathname` setter normalizes an empty string back to "/", so
  // we work in a local string to detect the no-path and no-version
  // cases.
  const trimmed = url.pathname.replace(/\/+$/, '');
  // Auto-inject `/v1` whenever the supplied path doesn't already
  // contain a `/vN` segment. This handles all four preset shapes:
  //   bare host                            -> /v1/<route>            (api.openai.com, api.anthropic.com)
  //   ends in /vN                          -> no inject              (api.openai.com/v1, /v1)
  //   /vN sub-path                         -> no inject              (api.deepinfra.com/v1/openai, openrouter.ai/api/v1)
  //   non-versioned compat sub-path        -> /v1/<route>            (api.deepseek.com/anthropic, api.minimaxi.com/anthropic)
  // Previously the check was end-of-path only, which broke the
  // /v1/openai sub-path case. A naive "non-empty path -> respect"
  // would break the /anthropic sub-path case. Matching `/vN` as a
  // segment anywhere in the path threads both correctly.
  url.pathname = /\/v\d+(\/|$)/.test(trimmed)
    ? `${trimmed}${path}`
    : `${trimmed}/v1${path}`;
  return url.toString();
}

export function extractOpenAIText(data: any): string {
  const choices = data?.choices;
  if (!Array.isArray(choices) || choices.length === 0) return '';
  const first = choices[0];
  if (typeof first?.delta?.content === 'string') return first.delta.content;
  if (typeof first?.text === 'string') return first.text;
  return '';
}

export function extractStreamErrorMessage(data: any): string {
  const err = data?.error;
  if (!err) return '';
  if (typeof err === 'string') return err;
  if (typeof err?.message === 'string') return err.message;
  try {
    return JSON.stringify(err);
  } catch {
    return 'unspecified provider error';
  }
}

export function extractGeminiText(data: any): string {
  const candidates = data?.candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return '';
  const parts = candidates[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts.map((part) => part?.text).filter((text) => typeof text === 'string').join('');
}

const benignGeminiFinishReasons = new Set(['', 'STOP', 'MAX_TOKENS', 'FINISH_REASON_UNSPECIFIED']);

export function extractGeminiBlockMessage(data: any): string {
  const feedback = data?.promptFeedback;
  if (typeof feedback?.blockReason === 'string' && feedback.blockReason) {
    const tail = typeof feedback.blockReasonMessage === 'string' && feedback.blockReasonMessage
      ? ` — ${feedback.blockReasonMessage}`
      : '';
    return `Gemini blocked the prompt (${feedback.blockReason})${tail}.`;
  }
  const candidates = data?.candidates;
  if (!Array.isArray(candidates)) return '';
  for (const candidate of candidates) {
    const reason = candidate?.finishReason;
    if (typeof reason !== 'string' || benignGeminiFinishReasons.has(reason)) continue;
    const tail = typeof candidate?.finishMessage === 'string' && candidate.finishMessage
      ? ` — ${candidate.finishMessage}`
      : '';
    return `Gemini stopped the response (${reason})${tail}.`;
  }
  return '';
}
