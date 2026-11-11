import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, databaseAvailable, registerUser, resetDatabase } from '../test/helpers.js';
import { prisma } from '../db.js';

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
});

describe.skipIf(hasDb)('auth (skipped)', () => {
  it('needs a reachable DATABASE_URL', () => {
    expect(hasDb).toBe(false);
  });
});
