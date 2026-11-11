import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, databaseAvailable, registerUser, resetDatabase } from '../test/helpers.js';
import { prisma } from '../db.js';
import { hashToken } from '../auth/session.js';

const hasDb = await databaseAvailable();

describe.skipIf(!hasDb)('auth (needs a database)', () => {
  beforeAll(resetDatabase);
  afterAll(async () => {
    await resetDatabase();
    await prisma.$disconnect();
  });

  describe('POST /api/auth/register', () => {
    it('creates the account and sets an httpOnly session cookie', async () => {
      const res = await request(app())
        .post('/api/auth/register')
        .send({ name: 'Asha', email: 'asha@example.test', password: 'a-long-enough-password' });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ name: 'Asha', email: 'asha@example.test' });
      expect(res.body.passwordHash).toBeUndefined();

      const cookies = res.headers['set-cookie'] as unknown as string[];
      expect(cookies.join(';')).toContain('nr_session=');
      expect(cookies.join(';')).toContain('HttpOnly');
    });

    it('creates the preferences row with it', async () => {
      const user = await registerUser(app());
      const prefs = await prisma.userPreference.findUnique({ where: { userId: user.id } });

      expect(prefs).not.toBeNull();
      expect(prefs?.fontSizePx).toBe(20);
    });

    it('rejects an email that is already registered', async () => {
      const instance = app();
      const body = {
        name: 'First',
        email: 'taken@example.test',
        password: 'a-long-enough-password',
      };

      await request(instance).post('/api/auth/register').send(body).expect(201);
      const res = await request(instance).post('/api/auth/register').send(body);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('rejects a password under ten characters', async () => {
      const res = await request(app())
        .post('/api/auth/register')
        .send({ name: 'Short', email: 'short@example.test', password: 'tiny' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('normalises the email, so case does not create a second account', async () => {
      const instance = app();
      await request(instance)
        .post('/api/auth/register')
        .send({ name: 'Case', email: 'Case@Example.Test', password: 'a-long-enough-password' })
        .expect(201);

      const res = await request(instance)
        .post('/api/auth/register')
        .send({ name: 'Case', email: 'case@example.test', password: 'a-long-enough-password' });

      expect(res.status).toBe(409);
    });
  });

  describe('POST /api/auth/login', () => {
    it('signs in with the right password', async () => {
      const instance = app();
      const user = await registerUser(instance);

      const res = await request(instance)
        .post('/api/auth/login')
        .send({ email: user.email, password: user.password });

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(user.id);
    });

    it('gives the same vague message for a wrong password and an unknown email', async () => {
      const instance = app();
      const user = await registerUser(instance);

      const wrongPassword = await request(instance)
        .post('/api/auth/login')
        .send({ email: user.email, password: 'not-the-password' });

      const unknownEmail = await request(instance)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.test', password: 'not-the-password' });

      expect(wrongPassword.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
    });
  });

  describe('GET /api/auth/me', () => {
    it('refuses without a session', async () => {
      const res = await request(app()).get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('returns the signed-in user', async () => {
      const instance = app();
      const user = await registerUser(instance, 'Meera');

      const res = await user.agent.get('/api/auth/me');

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: user.id, name: 'Meera' });
    });

    it('refuses a made-up cookie value', async () => {
      const res = await request(app())
        .get('/api/auth/me')
        .set('Cookie', 'nr_session=not-a-real-token');

      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('ends the session, so the same cookie stops working', async () => {
      const instance = app();
      const user = await registerUser(instance);

      await user.agent.get('/api/auth/me').expect(200);
      await user.agent.post('/api/auth/logout').expect(204);
      await user.agent.get('/api/auth/me').expect(401);
    });

    it('deletes the session row rather than only clearing the cookie', async () => {
      const instance = app();
      const user = await registerUser(instance);

      expect(await prisma.session.count({ where: { userId: user.id } })).toBe(1);
      await user.agent.post('/api/auth/logout').expect(204);
      expect(await prisma.session.count({ where: { userId: user.id } })).toBe(0);
    });

    it('succeeds even with no session, so a double sign-out is not an error', async () => {
      await request(app()).post('/api/auth/logout').expect(204);
    });
  });

  describe('POST /api/auth/forgot-password', () => {
    it('answers the same way whether or not the account exists', async () => {
      const instance = app();
      const user = await registerUser(instance);

      const known = await request(instance)
        .post('/api/auth/forgot-password')
        .send({ email: user.email });
      const unknown = await request(instance)
        .post('/api/auth/forgot-password')
        .send({ email: 'nobody@example.test' });

      expect(known.status).toBe(202);
      expect(unknown.status).toBe(202);
      expect(known.body).toEqual(unknown.body);
    });

    it('stores only a hash of the reset token', async () => {
      const instance = app();
      const user = await registerUser(instance);

      await request(instance).post('/api/auth/forgot-password').send({ email: user.email });

      const row = await prisma.passwordResetToken.findFirst({ where: { userId: user.id } });
      expect(row).not.toBeNull();
      expect(row?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(row?.usedAt).toBeNull();
    });
  });

  describe('POST /api/auth/change-password', () => {
    it('refuses when the current password is wrong', async () => {
      const instance = app();
      const user = await registerUser(instance);

      const res = await user.agent
        .post('/api/auth/change-password')
        .send({ currentPassword: 'wrong-password', newPassword: 'a-brand-new-password' });

      expect(res.status).toBe(400);
    });

    it('changes it and signs other devices out', async () => {
      const instance = app();
      const user = await registerUser(instance);

      // A second sign-in, standing in for another device.
      const other = request.agent(instance);
      await other
        .post('/api/auth/login')
        .send({ email: user.email, password: user.password })
        .expect(200);
      await other.get('/api/auth/me').expect(200);

      await user.agent
        .post('/api/auth/change-password')
        .send({ currentPassword: user.password, newPassword: 'a-brand-new-password' })
        .expect(204);

      // The other device is out, this one stays in.
      await other.get('/api/auth/me').expect(401);
      await user.agent.get('/api/auth/me').expect(200);

      // And the new password is the one that works.
      await request(instance)
        .post('/api/auth/login')
        .send({ email: user.email, password: 'a-brand-new-password' })
        .expect(200);
      await request(instance)
        .post('/api/auth/login')
        .send({ email: user.email, password: user.password })
        .expect(401);
    });
  });

  describe('POST /api/auth/reset-password', () => {
    /**
     * Only the hash of a reset token is stored, so a test cannot read one back
     * out of the database. It plants a known token instead, which is also how
     * it can control expiry.
     */
    async function plantToken(
      userId: string,
      {
        token = `reset-${Math.random().toString(36).slice(2)}${Math.random()
          .toString(36)
          .slice(2)}`,
        expiresInMs = 60 * 60 * 1000,
      } = {},
    ) {
      await prisma.passwordResetToken.create({
        data: {
          userId,
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + expiresInMs),
        },
      });
      return token;
    }

    it('sets the new password and signs every old session out', async () => {
      const instance = app();
      const user = await registerUser(instance);
      const token = await plantToken(user.id);

      await user.agent.get('/api/auth/me').expect(200);

      const res = await request(instance)
        .post('/api/auth/reset-password')
        .send({ token, password: 'a-replacement-password' });

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(user.id);

      // The session that existed before the reset is gone.
      await user.agent.get('/api/auth/me').expect(401);

      await request(instance)
        .post('/api/auth/login')
        .send({ email: user.email, password: 'a-replacement-password' })
        .expect(200);
      await request(instance)
        .post('/api/auth/login')
        .send({ email: user.email, password: user.password })
        .expect(401);
    });

    it('refuses the same token a second time', async () => {
      const instance = app();
      const user = await registerUser(instance);
      const token = await plantToken(user.id);

      await request(instance)
        .post('/api/auth/reset-password')
        .send({ token, password: 'first-replacement-password' })
        .expect(200);

      const second = await request(instance)
        .post('/api/auth/reset-password')
        .send({ token, password: 'second-replacement-password' });

      expect(second.status).toBe(400);

      // And the second password never took effect.
      await request(instance)
        .post('/api/auth/login')
        .send({ email: user.email, password: 'second-replacement-password' })
        .expect(401);
    });

    it('lets only one of two simultaneous uses through', async () => {
      const instance = app();
      const user = await registerUser(instance);
      const token = await plantToken(user.id);

      // The check and the write are one conditional update, so exactly one of
      // these can win however they interleave.
      const results = await Promise.all([
        request(instance)
          .post('/api/auth/reset-password')
          .send({ token, password: 'race-one-password' }),
        request(instance)
          .post('/api/auth/reset-password')
          .send({ token, password: 'race-two-password' }),
      ]);

      const statuses = results.map((r) => r.status).sort();
      expect(statuses).toEqual([200, 400]);
    });

    it('refuses an expired token', async () => {
      const instance = app();
      const user = await registerUser(instance);
      const token = await plantToken(user.id, { expiresInMs: -1000 });

      const res = await request(instance)
        .post('/api/auth/reset-password')
        .send({ token, password: 'a-replacement-password' });

      expect(res.status).toBe(400);
    });

    it('refuses an unknown token', async () => {
      const res = await request(app())
        .post('/api/auth/reset-password')
        .send({ token: 'a-token-that-was-never-issued', password: 'a-replacement-password' });

      expect(res.status).toBe(400);
    });

    it('will not revive a closed account', async () => {
      const instance = app();
      const user = await registerUser(instance);
      const token = await plantToken(user.id);

      await prisma.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } });

      const res = await request(instance)
        .post('/api/auth/reset-password')
        .send({ token, password: 'a-replacement-password' });

      expect(res.status).toBe(400);
    });
  });
});

describe.skipIf(hasDb)('auth (skipped)', () => {
  it('needs a reachable DATABASE_URL', () => {
    expect(hasDb).toBe(false);
  });
});
