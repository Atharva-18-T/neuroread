import { createHash } from 'node:crypto';
import type { CookieOptions, Response } from 'express';
import { prisma } from '../db.js';
import { generateToken } from './password.js';
import type { Env } from '../env.js';

export const SESSION_COOKIE_NAME = 'nr_session';

/**
 * Session tokens are 32 random bytes, so a single SHA-256 is the right store
 * for them — unlike a password, there is nothing to brute force. Only the hash
 * is written, so a leaked database dump cannot be used to sign in.
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function isExpired(expiresAt: Date, now: Date = new Date()): boolean {
  return expiresAt.getTime() <= now.getTime();
}

export function sessionExpiryFrom(ttlDays: number, now: Date = new Date()): Date {
  return new Date(now.getTime() + ttlDays * 24 * 60 * 60 * 1000);
}

export function sessionCookieOptions(config: Env): CookieOptions {
  return {
    httpOnly: true,
    // Lax, not Strict: Strict would drop the cookie when a reader follows a
    // link into the app from elsewhere, which looks like being logged out.
    // Lax is safe here because no state-changing request is a GET.
    sameSite: 'lax',
    secure: config.NODE_ENV === 'production',
    path: '/',
    maxAge: config.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  };
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
}

/** Issues a session row and returns the plaintext token, which is sent once as a cookie. */
export async function createSession(
  userId: string,
  ttlDays: number,
  userAgent?: string,
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateToken();
  const expiresAt = sessionExpiryFrom(ttlDays);

  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      userAgent: userAgent?.slice(0, 255) ?? null,
    },
  });

  return { token, expiresAt };
}

/**
 * Resolves a cookie value to its user, or null.
 *
 * An expired row is deleted rather than left to accumulate, and a soft-deleted
 * user is treated as no session at all.
 */
export async function resolveSession(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });

  if (!session) return null;

  if (isExpired(session.expiresAt)) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }

  if (session.user.deletedAt !== null) return null;

  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    createdAt: session.user.createdAt,
  };
}

export async function destroySession(token: string | undefined): Promise<void> {
  if (!token) return;
  await prisma.session
    .deleteMany({ where: { tokenHash: hashToken(token) } })
    .catch(() => undefined);
}

/** Used after a password change or reset, so an old cookie stops working. */
export async function destroyAllSessionsForUser(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } });
}

export function setSessionCookie(res: Response, token: string, config: Env): void {
  res.cookie(SESSION_COOKIE_NAME, token, sessionCookieOptions(config));
}

export function clearSessionCookie(res: Response, config: Env): void {
  const { maxAge: _maxAge, ...rest } = sessionCookieOptions(config);
  res.clearCookie(SESSION_COOKIE_NAME, rest);
}
