import type { Express, Response } from 'express';

import { getAuthContext } from '../../auth-routes.js';
import { redactSecrets, validateBaseUrl } from '../../connectionTest.js';
import { getProject, type SqliteDb } from '../../db.js';
import {
  finalizeDesignPackage,
  FinalizePackageLockedError,
  FinalizeUpstreamError,
} from '../../finalize-design.js';
import { isSafeId } from '../../projects.js';
import { createFinalizeBillingPort } from '../billing/finalize-design-billing.js';

type SendApiError = (
  res: Response,
  status: number,
  code: string,
  message: string,
  init?: Record<string, unknown>,
) => Response;

export interface RegisterFinalizeDesignRouteDeps {
  db: SqliteDb;
  projectsRoot: string;
  designSystemsRoot: string;
  sendApiError: SendApiError;
}

export function registerFinalizeDesignRoute(
  app: Express,
  deps: RegisterFinalizeDesignRouteDeps,
): void {
  const {
    db,
    projectsRoot: PROJECTS_DIR,
    designSystemsRoot: DESIGN_SYSTEMS_DIR,
    sendApiError,
  } = deps;
  const finalizeBilling = createFinalizeBillingPort({ db });

  app.post('/api/projects/:id/finalize/anthropic', async (req, res) => {
    const user = getAuthContext(req);
    if (!user) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    }
    if (!getProject(db, req.params.id, user.userId)) {
      return res.status(404).json({ error: 'project not found' });
    }
    // Billing: deduct points before the expensive upstream call.
    const billingResult = finalizeBilling.preflightAndConsume(user.userId);
    if (billingResult.ok === false) {
      return res.status(billingResult.status).json(billingResult.body);
    }
    const { costPerCall, consumed } = billingResult;

    const { apiKey, baseUrl, model, maxTokens } = (req.body || {}) as {
      apiKey?: unknown;
      baseUrl?: unknown;
      model?: unknown;
      maxTokens?: unknown;
    };
    // Refund helper: called on any error so consumed points are returned.
    const refundOnFinalizeError = (reason: string) => {
      finalizeBilling.refundOnError(user.userId, costPerCall, consumed, reason);
    };

    try {
      // Centralized path-traversal guard. `isSafeId` rejects pure-dot ids
      // that would otherwise resolve outside the daemon-managed project root.
      if (!isSafeId(req.params.id)) {
        return sendApiError(res, 400, 'BAD_REQUEST', 'invalid project id');
      }

      if (typeof apiKey !== 'string' || !apiKey.trim()) {
        return sendApiError(res, 400, 'BAD_REQUEST', 'apiKey is required');
      }
      if (typeof model !== 'string' || !model.trim()) {
        return sendApiError(res, 400, 'BAD_REQUEST', 'model is required');
      }
      if (baseUrl !== undefined) {
        if (typeof baseUrl !== 'string' || !baseUrl.trim()) {
          return sendApiError(res, 400, 'BAD_REQUEST', 'baseUrl must be a non-empty string when provided');
        }
        const validated = validateBaseUrl(baseUrl);
        if (validated.error) {
          return sendApiError(
            res,
            validated.forbidden ? 403 : 400,
            validated.forbidden ? 'FORBIDDEN' : 'BAD_REQUEST',
            validated.error,
          );
        }
      }
      if (maxTokens !== undefined && (typeof maxTokens !== 'number' || maxTokens <= 0)) {
        return sendApiError(res, 400, 'BAD_REQUEST', 'maxTokens must be a positive number when provided');
      }

      const project = getProject(db, req.params.id, user.userId);
      if (!project) {
        return sendApiError(res, 404, 'PROJECT_NOT_FOUND', 'project not found');
      }

      // Wire the request lifecycle into a server-side AbortController so
      // client disconnects abort the in-flight upstream call.
      const finalizeAbort = new AbortController();
      const abortFromRequest = (): void => {
        if (!finalizeAbort.signal.aborted) finalizeAbort.abort();
      };
      res.on('close', abortFromRequest);

      let result: unknown;
      try {
        result = await finalizeDesignPackage(
          db,
          PROJECTS_DIR,
          DESIGN_SYSTEMS_DIR,
          req.params.id,
          {
            apiKey,
            baseUrl: typeof baseUrl === 'string' ? baseUrl : undefined,
            model,
            maxTokens: typeof maxTokens === 'number' ? maxTokens : undefined,
            signal: finalizeAbort.signal,
          },
          user.userId,
        );
      } finally {
        res.off('close', abortFromRequest);
      }
      res.json(result);
    } catch (err) {
      const redactionApiKey = typeof apiKey === 'string' ? apiKey : undefined;

      // Concurrent finalize - the lockfile was already held by another call.
      if (err instanceof FinalizePackageLockedError) {
        refundOnFinalizeError('finalize_locked');
        return sendApiError(res, 409, 'CONFLICT', err.message);
      }

      // Upstream Anthropic error - status-aware mapping using shared codes.
      if (err instanceof FinalizeUpstreamError) {
        refundOnFinalizeError('upstream_non_2xx');
        const safeDetails = redactSecrets(err.rawText || '', [redactionApiKey]);
        const init = safeDetails ? { details: safeDetails } : {};
        if (err.status === 401) {
          return sendApiError(res, 401, 'UNAUTHORIZED', err.message, init);
        }
        if (err.status === 429) {
          return sendApiError(res, 429, 'RATE_LIMITED', err.message, init);
        }
        return sendApiError(res, 502, 'UPSTREAM_UNAVAILABLE', err.message, init);
      }

      const errName =
        err && typeof err === 'object' && 'name' in err ? (err as { name?: unknown }).name : '';
      if (errName === 'AbortError') {
        refundOnFinalizeError('sse_stream_aborted');
        return sendApiError(res, 503, 'UPSTREAM_UNAVAILABLE', 'finalize timed out');
      }

      // Unexpected runtime failure (file IO, db access, prompt build).
      refundOnFinalizeError('upstream_error');
      const errMessage = err instanceof Error ? err.message : String(err);
      const safeMsg = redactSecrets(errMessage, [redactionApiKey]);
      return sendApiError(res, 500, 'INTERNAL_ERROR', safeMsg);
    }
  });
}


