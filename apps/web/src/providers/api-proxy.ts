import { effectiveMaxTokens } from '../state/maxTokens';
import type { AppConfig, ChatMessage } from '../types';
import type { StreamHandlers } from './anthropic';
import { parseSseFrame } from './sse';
import { getStoredToken } from '../state/auth';
import { isLowPointsError, notifyLowPoints } from '../state/lowPointsBus';

export async function streamProxyEndpoint(
  endpoint: string,
  cfg: AppConfig,
  system: string,
  history: ChatMessage[],
  signal: AbortSignal,
  handlers: StreamHandlers,
): Promise<void> {
  const token = getStoredToken();
  if (!token) {
    handlers.onError(new Error('请先登录后再使用 AI 功能'));
    return;
  }

  let acc = '';
  const noiseFilter = createProxyNoiseFilter();

  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        systemPrompt: system,
        messages: history.map((m) => ({ role: m.role, content: m.content })),
        maxTokens: effectiveMaxTokens(cfg),
        apiVersion: cfg.apiVersion,
      }),
      signal,
    });

    if (!resp.ok || !resp.body) {
      const text = await resp.text().catch(() => '');
      reportProxyError(handlers, proxyHttpErrorMessage(resp.status, text));
      return;
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });

      while (true) {
        const match = buf.match(/\r?\n\r?\n/);
        if (!match || match.index === undefined) break;
        const frame = buf.slice(0, match.index);
        buf = buf.slice(match.index + match[0].length);

        const parsed = parseSseFrame(frame);
        if (!parsed || parsed.kind !== 'event') continue;

        if (parsed.event === 'delta') {
          const text = String(parsed.data.delta ?? parsed.data.text ?? '');
          if (text) {
            const visible = noiseFilter.push(text);
            if (visible) {
              acc += visible;
              handlers.onDelta(visible);
            }
          }
          continue;
        }

        if (parsed.event === 'error') {
          reportProxyError(handlers, proxyErrorMessage(parsed.data));
          return;
        }

        if (parsed.event === 'end') {
          const visible = noiseFilter.flush();
          if (visible) {
            acc += visible;
            handlers.onDelta(visible);
          }
          handlers.onStatus?.('正在整理结果');
          handlers.onDone(acc);
          return;
        }
      }
    }

    const finalFrame = parseSseFrame(buf);
    if (finalFrame?.kind === 'event') {
      if (finalFrame.event === 'delta') {
        const text = String(finalFrame.data.delta ?? finalFrame.data.text ?? '');
        if (text) {
          const visible = noiseFilter.push(text);
          if (visible) {
            acc += visible;
            handlers.onDelta(visible);
          }
        }
      } else if (finalFrame.event === 'error') {
        reportProxyError(handlers, proxyErrorMessage(finalFrame.data));
        return;
      } else if (finalFrame.event === 'end') {
        const visible = noiseFilter.flush();
        if (visible) {
          acc += visible;
          handlers.onDelta(visible);
        }
        handlers.onStatus?.('姝ｅ湪鏁寸悊缁撴灉');
        handlers.onDone(acc);
        return;
      }
    }

    const visible = noiseFilter.flush();
    if (visible) {
      acc += visible;
      handlers.onDelta(visible);
    }
    reportProxyError(handlers, 'AI 服务连接中断，本次调用未完成，请稍后重试。');
  } catch (err) {
    if ((err as Error).name === 'AbortError') return;
    reportProxyError(
      handlers,
      err instanceof Error ? err.message : String(err),
    );
  }
}

interface ProxyNoiseFilter {
  push(delta: string): string;
  flush(): string;
}

function createProxyNoiseFilter(): ProxyNoiseFilter {
  let inArtifact = false;
  let artifactTail = '';
  let pending = '';

  const flushPending = (final = false): string => {
    let out = '';
    while (true) {
      const match = pending.match(/\r?\n/);
      if (!match || match.index === undefined) break;
      const end = match.index + match[0].length;
      const line = pending.slice(0, end);
      pending = pending.slice(end);
      if (!isProxyControlNoiseLine(line)) out += line;
    }
    if ((final || pending.length > 300) && pending) {
      if (!isProxyControlNoiseLine(pending)) out += pending;
      pending = '';
    }
    return out;
  };

  return {
    push(delta: string): string {
      const probe = `${artifactTail}${delta}`;
      const lowerProbe = probe.toLowerCase();
      artifactTail = probe.slice(-80);

      if (inArtifact) {
        inArtifact = !lowerProbe.includes('</artifact>');
        return delta;
      }

      const artifactStart = delta.toLowerCase().indexOf('<artifact');
      if (artifactStart !== -1) {
        pending += delta.slice(0, artifactStart);
        const prefix = flushPending(true);
        const artifactDelta = delta.slice(artifactStart);
        inArtifact = !artifactDelta.toLowerCase().includes('</artifact>');
        return prefix + artifactDelta;
      }

      pending += delta;
      return flushPending(false);
    },
    flush(): string {
      return flushPending(true);
    },
  };
}

function isProxyControlNoiseLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;

  if (/^```(?:json|javascript|js)?\s*$/i.test(trimmed)) return true;
  if (/\b(TodoWrite|tool_use|tool_calls|function_call)\b/i.test(trimmed)) return true;
  if (/^\s*(?:[-*]\s*)?(?:tool plan|todo|plan)\s*[:：]/i.test(trimmed)) return true;
  if (/^<\/?(?:tool|tools?|function|functions?|system|assistant|analysis)\b/i.test(trimmed)) return true;

  const looksLikeControlJson =
    /"(?:todos?|tool|tool_use|tool_calls|function_call|artifact|identifier|arguments)"\s*:/.test(trimmed) ||
    /^["']?(?:todos?|tool|tool_use|tool_calls|function_call|artifact|identifier|arguments)["']?\s*:/.test(trimmed);
  if (looksLikeControlJson && /^[{\[",\]\}\s:\w.-]+$/.test(trimmed)) return true;
  if (/^[{}\[\],]+$/.test(trimmed)) return true;

  return false;
}

function reportProxyError(handlers: StreamHandlers, message: string): void {
  const friendly = friendlyProxyErrorMessage(message);
  if (isLowPointsError(new Error(friendly))) notifyLowPoints();
  handlers.onError(new Error(friendly));
}

function proxyHttpErrorMessage(status: number, text: string): string {
  if (status === 402) return '积分不足，请充值后再试';
  if (status === 401) return '请先登录后再使用 AI 功能';
  if (!text) return `请求失败，请稍后重试（${status}）`;
  try {
    const data = JSON.parse(text) as Record<string, unknown>;
    return proxyErrorMessage(data);
  } catch {
    return text;
  }
}

function proxyErrorMessage(data: Record<string, unknown>): string {
  const nested = data.error;
  if (nested && typeof nested === 'object' && 'message' in nested) {
    const message = (nested as { message?: unknown }).message;
    if (typeof message === 'string' && message) return message;
  }
  return String(data.message ?? 'proxy error');
}

function friendlyProxyErrorMessage(message: string): string {
  const text = String(message || '').trim();
  if (/积分不足|insufficient (points|credits|quota)/i.test(text)) {
    return '积分不足，请充值后再试';
  }
  if (/authentication required|unauthorized|请先登录/i.test(text)) {
    return '请先登录后再使用 AI 功能';
  }
  if (/rate.?limit|429|too many requests/i.test(text)) {
    return 'AI 服务请求过于频繁，请稍后再试。';
  }
  if (
    /(?:proxy|upstream|provider|openai|anthropic|azure|gemini|ollama|api key|bearer|http|json|timeout|network|fetch|socket)/i.test(text) ||
    /^[\[{]/.test(text)
  ) {
    return 'AI 服务暂时无法完成请求，本次调用已结束，请稍后重试。';
  }
  return text || 'AI 服务暂时无法完成请求，请稍后重试。';
}
