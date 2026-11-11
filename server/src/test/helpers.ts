import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../app.js';
import { prisma } from '../db.js';
import { loadEnv } from '../env.js';

/**
 * Integration-test support.
 *
 * These tests need a real PostgreSQL, because what they prove — that one user
 * cannot reach another user's rows — lives in the queries themselves. A mock
 * would only prove the mock. CI starts a Postgres service for them; locally
 * they are skipped unless DATABASE_URL points at a reachable database.
 */

export const testEnv = loadEnv({
  NODE_ENV: 'test',
  DATABASE_URL: process.env.DATABASE_URL ?? 'postgresql://u:p@localhost:5432/neuroread_test',
  SESSION_SECRET: 'test-only-session-secret-at-least-32-chars',
  AI_PROVIDER: 'mock',
});

export function app(): Express {
  return createApp(testEnv);
}

/**
 * Refuses to touch a database that is not obviously a scratch one.
 *
 * resetDatabase() deletes every user, which cascades to everything. Pointed at
 * a development database it destroys the demo account and any real work —
 * which is exactly what happened once during development, silently, because
 * the tests and the running app shared one database. The name has to say
 * "test".
 */
function assertScratchDatabase(): void {
  const url = testEnv.DATABASE_URL;
  let name: string;

  try {
    name = new URL(url).pathname.replace(/^\//, '');
  } catch {
    throw new Error('DATABASE_URL is not a valid URL, so the tests cannot check it is safe.');
  }

  if (!/test/i.test(name)) {
    throw new Error(
      `Refusing to run destructive tests against the database "${name}". ` +
        'These tests delete every row. Point DATABASE_URL at a throwaway database ' +
        'whose name contains "test".',
    );
  }
}

export async function databaseAvailable(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

/**
 * Deleting users cascades to everything owned by a user. PracticeExercise has
 * no user, so it is cleared separately.
 */
export async function resetDatabase(): Promise<void> {
  assertScratchDatabase();
  await prisma.practiceExercise.deleteMany();
  await prisma.user.deleteMany();
}

export interface TestUser {
  agent: request.Agent;
  email: string;
  password: string;
  id: string;
}

let counter = 0;

/** Registers a user through the real API and returns a cookie-persisting agent. */
export async function registerUser(instance: Express, name = 'Test Reader'): Promise<TestUser> {
  counter += 1;
  const email = `user${counter}.${Date.now()}@example.test`;
  const password = 'a-long-enough-password';

  const agent = request.agent(instance);
  const res = await agent.post('/api/auth/register').send({ name, email, password });

  if (res.status !== 201) {
    throw new Error(`registerUser failed: ${res.status} ${JSON.stringify(res.body)}`);
  }

  return { agent, email, password, id: res.body.id as string };
}

export async function createDocument(
  user: TestUser,
  title = 'A document',
  text = 'The cat sat on the mat. It was a warm afternoon.',
): Promise<string> {
  const res = await user.agent
    .post('/api/documents')
    .send({ title, text, sourceType: 'PASTE', language: 'en' });

  if (res.status !== 201) {
    throw new Error(`createDocument failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body.id as string;
}
