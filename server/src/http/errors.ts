import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { HTTP_STATUS_BY_ERROR_CODE, type ErrorCode } from '@neuroread/shared';

/**
 * The only error type route handlers throw. Everything reaching the handler
 * below without being one of these is treated as INTERNAL and its detail is
 * logged rather than sent (brief section 8: clear, non-sensitive messages).
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.details = details;
  }

  static unauthenticated(message = 'Please sign in to continue.') {
    return new AppError('UNAUTHENTICATED', message);
  }

  static forbidden(message = 'You do not have access to this.') {
    return new AppError('FORBIDDEN', message);
  }

  static notFound(message = 'Not found.') {
    return new AppError('NOT_FOUND', message);
  }

  static conflict(message: string) {
    return new AppError('CONFLICT', message);
  }

  static validation(message = 'Some of the information provided is not valid.', details?: unknown) {
    return new AppError('VALIDATION_FAILED', message, details);
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(HTTP_STATUS_BY_ERROR_CODE[err.code]).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(HTTP_STATUS_BY_ERROR_CODE.VALIDATION_FAILED).json({
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Some of the information provided is not valid.',
        details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
    });
    return;
  }

  // Unexpected: log the real thing, tell the client nothing useful to an attacker.
  console.error('[unhandled]', err);
  res.status(HTTP_STATUS_BY_ERROR_CODE.INTERNAL).json({
    error: { code: 'INTERNAL', message: 'Something went wrong on our side.' },
  });
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found.' } });
}
