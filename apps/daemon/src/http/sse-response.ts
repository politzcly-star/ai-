import type { Response } from 'express';
import { createCompatApiError, type CompatApiErrorCode, type CompatApiErrorInit } from './api-errors.js';

export const SSE_KEEPALIVE_INTERVAL_MS = 25_000;

export interface SseErrorPayload {
  message: string;
  error: ReturnType<typeof createCompatApiError>;
}

export interface SseResponseOptions {
  keepAliveIntervalMs?: number;
}

export interface SseResponse {
  send(event: string, data: unknown, id?: string | number | null): boolean;
  writeKeepAlive(): boolean;
  cleanup(): void;
  end(): void;
}

export function createSseErrorPayload(
  code: CompatApiErrorCode,
  message: string,
  init: CompatApiErrorInit = {},
): SseErrorPayload {
  return { message, error: createCompatApiError(code, message, init) };
}

export function createSseResponse(
  res: Response,
  { keepAliveIntervalMs = SSE_KEEPALIVE_INTERVAL_MS }: SseResponseOptions = {},
): SseResponse {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const canWrite = () => !res.destroyed && !res.writableEnded;
  const writeKeepAlive = () => {
    if (canWrite()) {
      res.write(': keepalive\n\n');
      return true;
    }
    return false;
  };

  let heartbeat: NodeJS.Timeout | null = null;
  if (keepAliveIntervalMs > 0) {
    heartbeat = setInterval(writeKeepAlive, keepAliveIntervalMs);
    heartbeat.unref?.();
  }

  const cleanup = () => {
    if (heartbeat) {
      clearInterval(heartbeat);
      heartbeat = null;
    }
  };

  res.on('close', cleanup);
  res.on('finish', cleanup);

  return {
    send(event, data, id = null) {
      if (!canWrite()) return false;
      // Assemble the full SSE event into a single write so id/event/data land
      // in one TCP chunk. Three separate writes would let `event: <type>` flush
      // ahead of the `data:` payload, which produces partial events for
      // consumers that read chunk-by-chunk (e.g. tests using a Response body
      // reader with a substring marker).
      const idLine = id !== null && id !== undefined ? `id: ${id}\n` : '';
      res.write(`${idLine}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      return true;
    },
    writeKeepAlive,
    cleanup,
    end() {
      cleanup();
      if (canWrite()) {
        res.end();
      }
    },
  };
}
