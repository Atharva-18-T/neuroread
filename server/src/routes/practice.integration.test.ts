import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  app,
  createDocument,
  databaseAvailable,
  registerUser,
  resetDatabase,
  type TestUser,
} from '../test/helpers.js';
import { prisma } from '../db.js';

/**
 * Practice exercises are built from the reader's own library, which makes them
 * private data in the same way a document is.
 *
 * Both tests here cover a leak that shipped: word exercises were cached in a
 * row with no owner, so the first reader to practise a word had their
 * distractors — words out of their own documents — served to everyone who
 * practised it afterwards. Grading accepted any exercise id and returned its
 * correct answer, which was another word out of someone's document.
 */

const hasDb = await databaseAvailable();

/** Puts a word into the reader's schedule the way looking one up would. */
async function trackWord(userId: string, word: string) {
  await prisma.wordDifficulty.create({ data: { userId, word, dueAt: new Date() } });
}

describe.skipIf(!hasDb)('practice privacy (needs a database)', () => {
  const instance = app();
  let alice: TestUser;
  let bob: TestUser;

  beforeAll(async () => {
    await resetDatabase();
    alice = await registerUser(instance, 'Alice');
    bob = await registerUser(instance, 'Bob');

    // Distinctive vocabularies, so a leak is unmistakable.
    await createDocument(
      alice,
      "Alice's notes",
      'The thorough surgeon examined the patient carefully and wrote detailed clinical notes.',
    );
    await createDocument(
      bob,
      "Bob's notes",
      'The thorough mechanic inspected the gearbox and replaced the damaged bearings quickly.',
    );

    await trackWord(alice.id, 'thorough');
    await trackWord(bob.id, 'thorough');
  });

  afterAll(async () => {
    await resetDatabase();
    await prisma.$disconnect();
  });

  it('builds each reader their own exercise for the same word', async () => {
    await alice.agent.post('/api/practice/sessions').send({ exerciseCount: 5 }).expect(201);
    await bob.agent.post('/api/practice/sessions').send({ exerciseCount: 5 }).expect(201);

    const exercises = await prisma.practiceExercise.findMany({
      where: { type: 'WORD_RECOGNITION', prompt: 'thorough' },
    });

    // One each, not one shared.
    expect(exercises.length).toBeGreaterThanOrEqual(2);
    expect(new Set(exercises.map((row) => row.userId)).size).toBeGreaterThanOrEqual(2);
    for (const exercise of exercises) {
      expect(exercise.userId).not.toBeNull();
    }
  });

  it('never offers one reader a word drawn from another reader’s documents', async () => {
    const bobsExercises = await prisma.practiceExercise.findMany({
      where: { userId: bob.id, type: 'WORD_RECOGNITION' },
    });

    const alicesWords = ['surgeon', 'patient', 'clinical', 'examined'];

    for (const exercise of bobsExercises) {
      const payload = exercise.payloadJson as { options?: string[] };
      for (const option of payload.options ?? []) {
        expect(alicesWords, `"${option}" came from Alice's documents`).not.toContain(option);
      }
    }
  });

  it('refuses an attempt against another reader’s exercise', async () => {
    const alicesExercise = await prisma.practiceExercise.findFirst({
      where: { userId: alice.id, type: 'WORD_RECOGNITION' },
    });
    expect(alicesExercise).not.toBeNull();

    const bobsSession = await bob.agent
      .post('/api/practice/sessions')
      .send({ exerciseCount: 5 })
      .expect(201);

    const res = await bob.agent.post('/api/practice/attempts').send({
      exerciseId: alicesExercise!.id,
      practiceSessionId: bobsSession.body.session.id,
      response: 'thorough',
      timeMs: 1200,
      quality: 0,
    });

    // 404, and crucially no correctAnswer in the body.
    expect(res.status).toBe(404);
    expect(res.body.correctAnswer).toBeUndefined();
  });

  it('refuses an attempt filed against another reader’s session', async () => {
    const bobsExercise = await prisma.practiceExercise.findFirst({
      where: { userId: bob.id, type: 'WORD_RECOGNITION' },
    });

    const alicesSession = await alice.agent
      .post('/api/practice/sessions')
      .send({ exerciseCount: 5 })
      .expect(201);

    const res = await bob.agent.post('/api/practice/attempts').send({
      exerciseId: bobsExercise!.id,
      practiceSessionId: alicesSession.body.session.id,
      response: 'thorough',
      timeMs: 1200,
      quality: 0,
    });

    expect(res.status).toBe(404);
  });

  it('grades a reader’s own exercise and schedules the word', async () => {
    const session = await bob.agent
      .post('/api/practice/sessions')
      .send({ exerciseCount: 5 })
      .expect(201);

    const exercise = session.body.exercises[0] as
      | { id: string; payload: { word?: string } }
      | undefined;
    expect(exercise).toBeDefined();

    const res = await bob.agent.post('/api/practice/attempts').send({
      exerciseId: exercise!.id,
      practiceSessionId: session.body.session.id,
      response: exercise!.payload.word ?? 'thorough',
      timeMs: 1500,
      quality: 0,
    });

    expect(res.status).toBe(200);
    expect(res.body.isCorrect).toBe(true);
    expect(res.body.nextDueAt).toBeTruthy();
  });

  it('refuses to grade an exercise that belongs to nobody', async () => {
    // Exercises gained an owner late, so rows written before that have no
    // userId and no documentId. Treating "no owner" as "everybody's" would
    // have let this leak survive the fix: the payload still holds whichever
    // reader's vocabulary built it.
    const ownerless = await prisma.practiceExercise.create({
      data: {
        type: 'WORD_RECOGNITION',
        prompt: 'thorough',
        payloadJson: { word: 'thorough', options: ['thorough', 'surgeon', 'clinical', 'patient'] },
        difficulty: 2,
        source: 'SEEDED',
      },
    });

    const session = await bob.agent
      .post('/api/practice/sessions')
      .send({ exerciseCount: 5 })
      .expect(201);

    const res = await bob.agent.post('/api/practice/attempts').send({
      exerciseId: ownerless.id,
      practiceSessionId: session.body.session.id,
      response: 'thorough',
      timeMs: 1200,
      quality: 0,
    });

    expect(res.status).toBe(404);
    expect(res.body.correctAnswer).toBeUndefined();

    await prisma.practiceExercise.delete({ where: { id: ownerless.id } });
  });

  it('keeps a deleted reader’s exercises from outliving them', async () => {
    const temp = await registerUser(instance, 'Temporary');
    await createDocument(temp, 'Throwaway', 'The thorough inspector checked everything twice.');
    await trackWord(temp.id, 'thorough');
    await temp.agent.post('/api/practice/sessions').send({ exerciseCount: 5 }).expect(201);

    expect(await prisma.practiceExercise.count({ where: { userId: temp.id } })).toBeGreaterThan(0);

    await prisma.user.delete({ where: { id: temp.id } });

    expect(await prisma.practiceExercise.count({ where: { userId: temp.id } })).toBe(0);
  });
});

describe.skipIf(hasDb)('practice privacy (skipped)', () => {
  it('needs a reachable DATABASE_URL', () => {
    expect(hasDb).toBe(false);
  });
});
