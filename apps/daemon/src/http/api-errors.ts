import type { Response } from 'express';

export type CompatApiErrorCode = string;

export interface CompatApiError {
  code: CompatApiErrorCode;
  message: string;
  details?: unknown;
  retryable?: boolean;
  requestId?: string;
  taskId?: string;
  [key: string]: unknown;
}

export interface CompatApiErrorResponse {
  error: CompatApiError;
}

export type CompatApiErrorInit = Omit<CompatApiError, 'code' | 'message'>;

export function createCompatApiError(
  code: CompatApiErrorCode,
  message: string,
  init: CompatApiErrorInit = {},
): CompatApiError {
  return { code, message, ...init };
}

export function createCompatApiErrorResponse(
  code: CompatApiErrorCode,
  message: string,
  init: CompatApiErrorInit = {},
): CompatApiErrorResponse {
  return { error: createCompatApiError(code, message, init) };
}

export function sendApiError(
  res: Response,
  status: number,
  code: CompatApiErrorCode,
  message: string,
  init: CompatApiErrorInit = {},
): Response {
  return res
    .status(status)
    .json(createCompatApiErrorResponse(code, message, init));
}
