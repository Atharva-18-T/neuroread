import type { NextFunction, Request, RequestHandler, Response } from 'express';
import rateLimit from 'express-rate-limit';
import type { ZodSchema } from 'zod';
import { AppError } from './errors.js';
import { SESSION_COOKIE_NAME, resolveSession, type SessionUser } from '../auth/session.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: SessionUser;
    }
  }
}

/**
 * Wraps an async handler so a rejected promise reaches the error middleware.
 * Express 4 does not do this itself; without it a thrown AppError becomes a
 * hung request instead of a 4xx.
 */
export function handler(fn: (req: Request, res: Response) => Promise<void> | void): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

/** Attaches req.user when a valid session cookie is present. Never rejects. */
export const attachUser: RequestHandler = (req, _res, next) => {
  const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;

  resolveSession(token)
    .then((user) => {
      if (user) req.user = user;
      next();
    })
    .catch(next);
};

/** Guards a private route. Must run after attachUser. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    next(AppError.unauthenticated());
    return;
  }
  next();
};

/**
 * The signed-in user, for handlers mounted behind requireAuth.
 * Throws rather than returning undefined, so a route that forgets the guard
 * fails loudly in tests instead of silently reading everyone's rows.
 */
export function currentUser(req: Request): SessionUser {
  if (!req.user) {
    throw new AppError('INTERNAL', 'Route requires authentication but requireAuth did not run.');
  }
  return req.user;
}

/** Parses and replaces req.body, so handlers receive typed, validated input. */
export function validateBody<T>(schema: ZodSchema<T>): RequestHandler {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export function validateQuery<T>(schema: ZodSchema<T>): RequestHandler {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    // req.query is a getter on some Express versions; assign through defineProperty.
    Object.defineProperty(req, 'query', { value: parsed.data, writable: true });
    next();
  };
}

const rateLimitHandler = (_req: Request, _res: Response, next: NextFunction): void => {
  next(new AppError('RATE_LIMITED', 'Too many attempts. Please wait a minute and try again.'));
};

/**
 * Sign-in and sign-up are the endpoints worth slowing down: scrypt makes each
 * attempt expensive for us as well as for an attacker.
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  handler: rateLimitHandler,
});

/** Password reset requests, which send mail and create tokens. */
export const resetRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  handler: rateLimitHandler,
});
