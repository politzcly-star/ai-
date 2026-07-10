import type { Express, Response } from 'express';
import {
  runAgentConnectionDiagnostics,
  runProviderConnectionDiagnostics,
  runProviderModelDiscoveryDiagnostics,
} from '../providers/provider-diagnostics.js';

type ApiErrorCode = string;

type SendApiError = (
  res: Response,
  status: number,
  code: ApiErrorCode,
  message: string,
  init?: Record<string, unknown>,
) => Response;

export interface RegisterProviderDiagnosticsRoutesDeps {
  sendApiError: SendApiError;
}

export function registerProviderDiagnosticsRoutes(
  app: Express,
  deps: RegisterProviderDiagnosticsRoutesDeps,
): void {
  const { sendApiError } = deps;

  // ---- Connection tests (single-shot JSON; no SSE) ------------------------
  // Settings dialog uses these to verify a config works without sending a
  // real chat. Always return HTTP 200 with `ok: false` on upstream-caused
  // failures so the web layer can render a categorized inline status without
  // unwrapping nested error envelopes; real 4xx/5xx here mean a malformed
  // request or daemon bug.
  app.post('/api/provider/models', async (req, res) => {
    const controller = new AbortController();
    const abortIfRequestAborted = () => {
      if ((req.aborted || !req.complete) && !res.writableEnded) {
        controller.abort();
      }
    };
    const abortIfResponseClosed = () => {
      if (!res.writableEnded) controller.abort();
    };
    req.on('close', abortIfRequestAborted);
    res.on('close', abortIfResponseClosed);
    const body = req.body || {};
    try {
      const outcome = await runProviderModelDiscoveryDiagnostics(
        body,
        controller.signal,
      );
      if (outcome.status === 'error') {
        return sendApiError(
          res,
          outcome.error.status,
          outcome.error.code,
          outcome.error.message,
        );
      }
      return res.json(outcome.result);
    } catch (err) {
      console.warn(
        `[provider:models] uncaught: ${err instanceof Error ? err.message : String(err)}`,
      );
      return sendApiError(res, 500, 'INTERNAL', 'Provider model discovery failed');
    }
  });

  app.post('/api/test/connection', async (req, res) => {
    const controller = new AbortController();
    const abortIfRequestAborted = () => {
      if ((req.aborted || !req.complete) && !res.writableEnded) {
        controller.abort();
      }
    };
    const abortIfResponseClosed = () => {
      if (!res.writableEnded) controller.abort();
    };
    req.on('close', abortIfRequestAborted);
    res.on('close', abortIfResponseClosed);
    const body = req.body || {};
    try {
      if (body.mode === 'provider') {
        try {
          const outcome = await runProviderConnectionDiagnostics(
            body,
            controller.signal,
          );
          if (outcome.status === 'error') {
            return sendApiError(
              res,
              outcome.error.status,
              outcome.error.code,
              outcome.error.message,
            );
          }
          return res.json(outcome.result);
        } catch (err) {
          console.warn(
            `[test:provider] uncaught: ${err instanceof Error ? err.message : String(err)}`,
          );
          return sendApiError(res, 500, 'INTERNAL', 'Connection test failed');
        }
      }

      if (body.mode === 'agent') {
        try {
          const outcome = await runAgentConnectionDiagnostics(
            body,
            controller.signal,
          );
          if (outcome.status === 'error') {
            return sendApiError(
              res,
              outcome.error.status,
              outcome.error.code,
              outcome.error.message,
            );
          }
          return res.json(outcome.result);
        } catch (err) {
          console.warn(
            `[test:agent] uncaught: ${err instanceof Error ? err.message : String(err)}`,
          );
          return sendApiError(res, 500, 'INTERNAL', 'Agent test failed');
        }
      }

      return sendApiError(
        res,
        400,
        'BAD_REQUEST',
        'mode must be one of provider|agent',
      );
    } finally {
      req.off('close', abortIfRequestAborted);
      res.off('close', abortIfResponseClosed);
    }
  });
}
