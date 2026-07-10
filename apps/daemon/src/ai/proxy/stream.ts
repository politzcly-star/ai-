export interface CollectedSseFrame {
  event: string;
  payload: string;
  data: any | null;
}

export interface CollectedNdjsonFrame {
  data: any;
}

interface UpstreamStreamReader {
  read(): Promise<{ done: boolean; value?: Uint8Array }>;
}

interface UpstreamStreamResponse {
  body: {
    getReader(): UpstreamStreamReader;
  };
}

type MaybePromise<T> = T | Promise<T>;

export function collectSseFrame(frame: string): CollectedSseFrame {
  const lines = frame.replace(/\r/g, '').split('\n');
  const dataLines: string[] = [];
  let event = 'message';
  for (const line of lines) {
    if (line.startsWith('event:')) {
      event = line.slice(6).trim();
      continue;
    }
    if (!line.startsWith('data:')) continue;
    let value = line.slice(5);
    if (value.startsWith(' ')) value = value.slice(1);
    dataLines.push(value);
  }
  const payload = dataLines.join('\n');
  if (!payload) return { event, payload: '', data: null };
  if (payload === '[DONE]') return { event, payload, data: null };
  try {
    return { event, payload, data: JSON.parse(payload) };
  } catch {
    return { event, payload, data: null };
  }
}

export async function streamUpstreamSse(
  response: UpstreamStreamResponse,
  onFrame: (frame: CollectedSseFrame) => MaybePromise<boolean | void>,
): Promise<void> {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    while (true) {
      const match = buffer.match(/\r?\n\r?\n/);
      if (!match || match.index === undefined) break;
      const frame = buffer.slice(0, match.index);
      buffer = buffer.slice(match.index + match[0].length);
      if (await onFrame(collectSseFrame(frame))) return;
    }
  }

  const tail = buffer.trim();
  if (tail) await onFrame(collectSseFrame(tail));
}

// Ollama Cloud streams NDJSON (newline-delimited JSON): each line is a
// complete JSON object. Parse per-line and dispatch parsed objects.
export async function streamUpstreamNdjson(
  response: UpstreamStreamResponse,
  onFrame: (frame: CollectedNdjsonFrame) => MaybePromise<boolean | void>,
): Promise<void> {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newline = buffer.indexOf('\n');
    while (newline !== -1) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      newline = buffer.indexOf('\n');
      if (!line) continue;
      try {
        const data = JSON.parse(line);
        if (await onFrame({ data })) return;
      } catch {
        // skip unparseable lines
      }
    }
  }

  const tail = buffer.trim();
  if (tail) {
    try {
      const data = JSON.parse(tail);
      await onFrame({ data });
    } catch {
      // skip
    }
  }
}
