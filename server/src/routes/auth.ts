import { Router } from 'express';
import {
  changePasswordRequestSchema,
  forgotPasswordRequestSchema,
  loginRequestSchema,
  registerRequestSchema,
  resetPasswordRequestSchema,
  type CurrentUser,
} from '@neuroread/shared';
import { prisma } from '../db.js';
import { generateToken, hashPassword, verifyPassword } from '../auth/password.js';
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  createSession,
  destroyAllSessionsForUser,
  destroySession,
  hashToken,
  setSessionCookie,
  type SessionUser,
} from '../auth/session.js';
import { AppError } from '../http/errors.js';
import {
  authRateLimiter,
  currentUser,
  handler,
  requireAuth,
  resetRateLimiter,
  validateBody,
} from '../http/middleware.js';
import type { Env } from '../env.js';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

/**
 * A real scrypt hash of a value nobody knows, used to spend the same time
 * verifying a password for an email that does not exist as for one that does.
 * Without it, response time tells an attacker which emails are registered.
 */
const DUMMY_HASH_PROMISE = hashPassword(generateToken());

/**
 * What, if anything, to write to the log when a password reset is requested.
 *
 * A reset token is a credential: it takes over the account for an hour. On a
 * hosting platform stdout goes to a log aggregator that is retained, often
 * shipped onward, and readable by anyone with dashboard access — so the token
 * must never reach it in production, however convenient that is while email
 * delivery is still an open decision.
 *
 * Development prints the whole link, because there is nowhere else for it to
 * go and the data is disposable. Production records only that a reset was
 * asked for, which is useful for support and for spotting abuse, and gives
 * away nothing.
 */
export function passwordResetLogLine(
  nodeEnv: Env['NODE_ENV'],
  appOrigin: string,
  userId: string,
  token: string,
): string | null {
  if (nodeEnv === 'test') return null;

  if (nodeEnv === 'development') {
    return `[password reset] ${appOrigin}/reset-password?token=${token}`;
  }

  return `[password reset] requested for user ${userId} — no delivery configured, so no link was issued`;
}

function toCurrentUser(user: SessionUser): CurrentUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
  };
}

export function authRouter(config: Env): Router {
  const router = Router();

  router.post(
    '/register',
    authRateLimiter,
    validateBody(registerRequestSchema),
    handler(async (req, res) => {
      const { name, email, password } = req.body as {
        name: string;
        email: string;
        password: string;
      };

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        throw AppError.conflict('That email already has an account. Try signing in instead.');
      }

      const user = await prisma.user.create({
        data: {
          name,
          email,
          passwordHash: await hashPassword(password),
          // Every user gets a preferences row immediately, so the reader never
          // has to cope with a missing one.
          preference: { create: {} },
        },
      });

      const { token } = await createSession(
        user.id,
        config.SESSION_TTL_DAYS,
        req.get('user-agent'),
      );
      setSessionCookie(res, token, config);

      res.status(201).json(toCurrentUser(user));
    }),
  );

  router.post(
    '/login',
    authRateLimiter,
    validateBody(loginRequestSchema),
    handler(async (req, res) => {
      const { email, password } = req.body as { email: string; password: string };

      const user = await prisma.user.findUnique({ where: { email } });

      const ok =
        user && user.deletedAt === null
          ? await verifyPassword(password, user.passwordHash)
          : await verifyPassword(password, await DUMMY_HASH_PROMISE);

      // One message for both failures: saying which half was wrong would let
      // anyone test whether an email is registered.
      if (!ok || !user || user.deletedAt !== null) {
        throw new AppError('UNAUTHENTICATED', 'That email and password do not match.');
      }

      const { token } = await createSession(
        user.id,
        config.SESSION_TTL_DAYS,
        req.get('user-agent'),
      );
      setSessionCookie(res, token, config);

      res.json(toCurrentUser(user));
    }),
  );

  router.post(
    '/logout',
    handler(async (req, res) => {
      await destroySession(req.cookies?.[SESSION_COOKIE_NAME] as string | undefined);
      clearSessionCookie(res, config);
      res.status(204).end();
    }),
  );

  router.get(
    '/me',
    requireAuth,
    handler((req, res) => {
      res.json(toCurrentUser(currentUser(req)));
    }),
  );

  router.post(
    '/forgot-password',
    resetRateLimiter,
    validateBody(forgotPasswordRequestSchema),
    handler(async (req, res) => {
      const { email } = req.body as { email: string };
      const user = await prisma.user.findUnique({ where: { email } });

      if (user && user.deletedAt === null) {
        const token = generateToken();
        await prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash: hashToken(token),
            expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
          },
        });

        const line = passwordResetLogLine(config.NODE_ENV, config.APP_ORIGIN, user.id, token);
        if (line) console.log(line);
      }

      // 202 whether or not the account exists.
      res.status(202).json({ ok: true });
    }),
  );

  router.post(
    '/reset-password',
    // Unauthenticated and expensive: every call hashes a password. Without a
    // limit, anyone can spend this server's CPU by posting junk tokens. The
    // other three password endpoints were already limited; this one was not.
    authRateLimiter,
    validateBody(resetPasswordRequestSchema),
    handler(async (req, res) => {
      const { token, password } = req.body as { token: string; password: string };
      const tokenHash = hashToken(token);

      const expired = AppError.validation(
        'This link has expired or has already been used. Please request a new one.',
      );

      // A cheap read before the expensive part. Hashing a password costs one
      // scrypt, so hashing before knowing the token is plausible would let an
      // unauthenticated caller burn CPU with junk tokens. This read is only a
      // filter and is deliberately not trusted: the conditional update below
      // is what actually makes the token single-use.
      const candidate = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
      if (!candidate || candidate.usedAt !== null || candidate.expiresAt.getTime() <= Date.now()) {
        throw expired;
      }

      // Hashed before the transaction opens, so scrypt never runs while this
      // request is holding row locks.
      const passwordHash = await hashPassword(password);

      const user = await prisma.$transaction(async (tx) => {
        // Claim the token with a conditional write rather than reading it and
        // then trusting what was read: the condition is evaluated by the
        // database, so of two requests arriving together exactly one updates a
        // row. Checking first and updating after would let both through.
        const claimed = await tx.passwordResetToken.updateMany({
          where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
          data: { usedAt: new Date() },
        });

        if (claimed.count !== 1) throw expired;

        const row = await tx.passwordResetToken.findUniqueOrThrow({
          where: { tokenHash },
          include: { user: true },
        });

        // A closed account must not be revivable through a stale reset link.
        if (row.user.deletedAt !== null) throw expired;

        await tx.user.update({ where: { id: row.userId }, data: { passwordHash } });
        // Everything signed in with the old password stops working.
        await tx.session.deleteMany({ where: { userId: row.userId } });

        return row.user;
      });

      const { token: sessionToken } = await createSession(
        user.id,
        config.SESSION_TTL_DAYS,
        req.get('user-agent'),
      );
      setSessionCookie(res, sessionToken, config);

      res.json(
        toCurrentUser({
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        }),
      );
    }),
  );

  router.post(
    '/change-password',
    // Verifying the current password costs one scrypt hash, so this is both a
    // guess-the-password endpoint for anyone holding a stolen session cookie
    // and a cheap way to burn server CPU. Rate limited for both reasons.
    authRateLimiter,
    requireAuth,
    validateBody(changePasswordRequestSchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const { currentPassword, newPassword } = req.body as {
        currentPassword: string;
        newPassword: string;
      };

      const user = await prisma.user.findUniqueOrThrow({ where: { id: me.id } });

      if (!(await verifyPassword(currentPassword, user.passwordHash))) {
        throw AppError.validation('Your current password is not right.');
      }

      await prisma.user.update({
        where: { id: me.id },
        data: { passwordHash: await hashPassword(newPassword) },
      });
      await destroyAllSessionsForUser(me.id);

      // The user who made the change stays signed in here.
      const { token } = await createSession(me.id, config.SESSION_TTL_DAYS, req.get('user-agent'));
      setSessionCookie(res, token, config);

      res.status(204).end();
    }),
  );

  return router;
}
