import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { loadEnv } from '../env.js';
import { databaseAvailable, registerUser, resetDatabase } from '../test/helpers.js';
import { prisma } from '../db.js';

/**
 * The AI budget.
 *
 * The first version checked the budget, called the provider, then recorded the
 * call. A burst of concurrent requests all passed the check before any of them
 * had been recorded, so every one reached the provider — on a paid plan that
 * is real money, and on a free tier it is the whole quota. The budget is now
 * reserved before the call, and these tests hold it there.
 */

const hasDb = await databaseAvailable();

/** A tiny budget makes the limit reachable in a test. */
const BUDGET = 3;

const tightEnv = loadEnv({
  NODE_ENV: 'test',
  DATABASE_URL: process.env.DATABASE_URL ?? 'postgresql://u:p@localhost:5432/neuroread_test',
  SESSION_SECRET: 'test-only-session-secret-at-least-32-chars',
  AI_PROVIDER: 'mock',
  AI_REQUESTS_PER_HOUR: String(BUDGET),
});

const PASSAGE =
  'The committee determined that implementation of the recommended modifications ' +
  'necessitated additional expenditure beyond the current period.';

describe.skipIf(!hasDb)('AI budget (needs a database)', () => {
  const instance = createApp(tightEnv);

  beforeAll(resetDatabase);
  afterAll(async () => {
    await resetDatabase();
    await prisma.$disconnect();
  });

  it('allows requests up to the budget and refuses the next one', async () => {
    const user = await registerUser(instance, 'Budgeted');

    for (let i = 0; i < BUDGET; i += 1) {
      const res = await user.agent.post('/api/ai/simplify').send({ text: PASSAGE, targetGrade: 6 });
      expect(res.status, `request ${i + 1} should have been allowed`).toBe(200);
    }

    const refused = await user.agent
      .post('/api/ai/simplify')
      .send({ text: PASSAGE, targetGrade: 6 });

    expect(refused.status).toBe(429);
    expect(refused.body.error.code).toBe('RATE_LIMITED');
  });

  it('does not let a burst of concurrent requests all through', async () => {
    const user = await registerUser(instance, 'Bursty');

    // Ten at once against a budget of three. Checking first and recording
    // afterwards would let all ten reach the provider.
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        user.agent.post('/api/ai/simplify').send({ text: PASSAGE, targetGrade: 6 }),
      ),
    );

    const allowed = results.filter((res) => res.status === 200).length;
    const refused = results.filter((res) => res.status === 429).length;

    // Exactly the budget, not "at most". Reservations are serialised per
    // reader, so the count is deterministic however the requests interleave.
    expect(allowed).toBe(BUDGET);
    expect(refused).toBe(10 - BUDGET);
  });

  it('does not charge a refused request against the budget', async () => {
    const user = await registerUser(instance, 'Refused');

    for (let i = 0; i < BUDGET + 2; i += 1) {
      await user.agent.post('/api/ai/simplify').send({ text: PASSAGE, targetGrade: 6 });
    }

    const refusedRows = await prisma.aiUsageLog.count({
      where: { userId: user.id, status: 'RATE_LIMITED' },
    });
    const chargedRows = await prisma.aiUsageLog.count({
      where: { userId: user.id, status: { in: ['SUCCESS', 'ERROR', 'PENDING'] } },
    });

    expect(refusedRows).toBeGreaterThan(0);
    // Refused calls never reached the provider, so they cost nothing.
    expect(chargedRows).toBe(BUDGET);
  });

  it('records no passage text in the usage log', async () => {
    const user = await registerUser(instance, 'Private');
    await user.agent.post('/api/ai/simplify').send({ text: PASSAGE, targetGrade: 6 });

    const rows = await prisma.aiUsageLog.findMany({ where: { userId: user.id } });
    expect(rows.length).toBeGreaterThan(0);

    for (const row of rows) {
      expect(JSON.stringify(row)).not.toContain('committee');
      expect(JSON.stringify(row)).not.toContain('expenditure');
    }
  });

  it('keeps one reader’s usage from spending another’s budget', async () => {
    const heavy = await registerUser(instance, 'Heavy');
    const light = await registerUser(instance, 'Light');

    for (let i = 0; i < BUDGET + 1; i += 1) {
      await heavy.agent.post('/api/ai/simplify').send({ text: PASSAGE, targetGrade: 6 });
    }

    const res = await light.agent.post('/api/ai/simplify').send({ text: PASSAGE, targetGrade: 6 });
    expect(res.status).toBe(200);
  });

  it('labels every answer as generated, and names the provider', async () => {
    const user = await registerUser(instance, 'Labelled');
    const res = await user.agent.post('/api/ai/simplify').send({ text: PASSAGE, targetGrade: 6 });

    expect(res.body.generated).toBe(true);
    expect(res.body.provider).toBe('mock');
    expect(res.body.simplifiedReadability.fleschKincaidGrade).toBeLessThan(
      res.body.originalReadability.fleschKincaidGrade,
    );
  });
});

describe.skipIf(hasDb)('AI budget (skipped)', () => {
  it('needs a reachable DATABASE_URL', () => {
    expect(hasDb).toBe(false);
  });
});
