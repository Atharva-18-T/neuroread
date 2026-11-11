import { Router } from 'express';
import {
  COMMON_WORDS,
  INITIAL_SCHEDULE,
  checkSpelling,
  spellingQuality,
  describeInterval,
  nextDueDate,
  qualityFrom,
  review,
  similarWords,
  splitWords,
  startPracticeSessionRequestSchema,
  submitAttemptRequestSchema,
  type Quality,
} from '@neuroread/shared';
import { prisma } from '../db.js';
import { AppError } from '../http/errors.js';
import { currentUser, handler, requireAuth, validateBody } from '../http/middleware.js';

/**
 * Practice (E2, E3).
 *
 * Exercises are built from the reader's own documents and from the words they
 * have looked up, rather than from a fixed word list, and the SM-2 scheduler
 * decides what comes back when. The server recomputes every interval from the
 * submitted answer, so the schedule cannot be shifted from the browser.
 */

/** Words long enough to be worth practising, from the reader's own library. */
async function vocabularyFor(userId: string): Promise<string[]> {
  const documents = await prisma.document.findMany({
    where: { userId, deletedAt: null },
    select: { extractedText: true },
    orderBy: { updatedAt: 'desc' },
    take: 10,
  });

  const words = new Set<string>();
  for (const document of documents) {
    for (const word of splitWords(document.extractedText)) {
      const lower = word.toLowerCase();
      if (lower.length >= 5 && /^[a-z]+$/.test(lower)) words.add(lower);
    }
  }
  return [...words];
}

/** Consecutive days ending today on which the reader practised. */
function streakFrom(dates: Date[]): number {
  const days = new Set(dates.map((date) => date.toISOString().slice(0, 10)));
  if (days.size === 0) return 0;

  let streak = 0;
  const cursor = new Date();

  // Today not yet practised is not a broken streak, so start from yesterday
  // unless today is already there.
  if (!days.has(cursor.toISOString().slice(0, 10))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

export function practiceRouter(): Router {
  const router = Router();

  router.use(requireAuth);

  router.get(
    '/due',
    handler(async (req, res) => {
      const me = currentUser(req);
      const now = new Date();
      const endOfToday = new Date(now);
      endOfToday.setHours(23, 59, 59, 999);

      const [dueNow, dueToday, totalTracked, sessions] = await Promise.all([
        prisma.wordDifficulty.count({ where: { userId: me.id, dueAt: { lte: now } } }),
        prisma.wordDifficulty.count({ where: { userId: me.id, dueAt: { lte: endOfToday } } }),
        prisma.wordDifficulty.count({ where: { userId: me.id } }),
        prisma.practiceSession.findMany({
          where: { userId: me.id },
          select: { startedAt: true },
          orderBy: { startedAt: 'desc' },
          take: 120,
        }),
      ]);

      res.json({
        dueNow,
        dueToday,
        totalTracked,
        streakDays: streakFrom(sessions.map((session) => session.startedAt)),
      });
    }),
  );

  router.post(
    '/sessions',
    validateBody(startPracticeSessionRequestSchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const { exerciseCount, documentId } = req.body as {
        exerciseCount: number;
        documentId?: string | null;
      };

      const now = new Date();
      const due = await prisma.wordDifficulty.findMany({
        where: { userId: me.id, dueAt: { lte: now } },
        orderBy: { dueAt: 'asc' },
        take: exerciseCount,
      });

      const vocabulary = await vocabularyFor(me.id);
      const exercises: Array<{ id: string; type: string; prompt: string; payload: unknown }> = [];

      // One word-recognition exercise per word that is due.
      for (const entry of due) {
        // Distractors come from the reader's own library first, because words
        // they have actually met make a better test. A small library may hold
        // nothing similar enough, so a generic list tops it up rather than
        // letting the word be skipped and the session come back empty.
        const fromLibrary = similarWords(entry.word, vocabulary, 3);
        const options =
          fromLibrary.length >= 3
            ? fromLibrary
            : [
                ...fromLibrary,
                ...similarWords(
                  entry.word,
                  [...COMMON_WORDS].filter((word) => !fromLibrary.includes(word)),
                  3 - fromLibrary.length,
                ),
              ];

        if (options.length < 3) continue;

        const prompt = entry.word;

        // Scoped to this reader. The options are words from their own
        // documents, so reusing another reader's row for the same word would
        // hand them someone else's vocabulary.
        const existing = await prisma.practiceExercise.findFirst({
          where: { userId: me.id, type: 'WORD_RECOGNITION', prompt },
        });

        const exercise =
          existing ??
          (await prisma.practiceExercise.create({
            data: {
              userId: me.id,
              type: 'WORD_RECOGNITION',
              prompt,
              payloadJson: { word: entry.word, options: [entry.word, ...options].sort() },
              difficulty: Math.min(5, 1 + entry.lapses),
              source: 'SEEDED',
            },
          }));

        exercises.push({
          id: exercise.id,
          type: exercise.type,
          prompt: exercise.prompt,
          payload: exercise.payloadJson,
        });
      }

      // Every third due word is asked as spelling instead of recognition.
      // Recognising a word among four and producing it from memory are
      // different skills, and only ever doing the first flatters the reader.
      for (const [index, entry] of due.entries()) {
        if (exercises.length >= exerciseCount) break;
        if (index % 3 !== 2) continue;

        const existing = await prisma.practiceExercise.findFirst({
          where: { userId: me.id, type: 'SPELLING', prompt: entry.word },
        });

        const exercise =
          existing ??
          (await prisma.practiceExercise.create({
            data: {
              userId: me.id,
              type: 'SPELLING',
              prompt: entry.word,
              payloadJson: { word: entry.word },
              difficulty: Math.min(5, 2 + entry.lapses),
              source: 'SEEDED',
            },
          }));

        exercises.push({
          id: exercise.id,
          type: exercise.type,
          prompt: exercise.prompt,
          payload: exercise.payloadJson,
        });
      }

      // Top up with comprehension questions generated from their documents.
      if (exercises.length < exerciseCount) {
        const owned = await prisma.document.findMany({
          where: { userId: me.id, deletedAt: null, ...(documentId ? { id: documentId } : {}) },
          select: { id: true },
        });

        const generated = await prisma.practiceExercise.findMany({
          where: {
            type: 'COMPREHENSION_MCQ',
            documentId: { in: owned.map((document) => document.id) },
          },
          take: exerciseCount - exercises.length,
        });

        for (const exercise of generated) {
          exercises.push({
            id: exercise.id,
            type: exercise.type,
            prompt: exercise.prompt,
            payload: exercise.payloadJson,
          });
        }
      }

      const session = await prisma.practiceSession.create({
        data: { userId: me.id, exerciseCount: exercises.length },
      });

      res.status(201).json({
        session: {
          id: session.id,
          startedAt: session.startedAt.toISOString(),
          endedAt: null,
          exerciseCount: exercises.length,
          correctCount: 0,
          scorePercent: null,
        },
        exercises,
      });
    }),
  );

  router.post(
    '/attempts',
    validateBody(submitAttemptRequestSchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const { exerciseId, practiceSessionId, response, timeMs } = req.body as {
        exerciseId: string;
        practiceSessionId: string;
        response: string;
        timeMs: number;
      };

      const [exercise, session] = await Promise.all([
        // Scoped by ownership. Without this, submitting someone else's
        // exercise id returns its correct answer, which is a word out of
        // their document.
        // Every exercise belongs to someone: it is either built for this
        // reader from their own library, or generated from a document they
        // own. There is deliberately no "belongs to nobody" case — rows
        // written before exercises had an owner would have matched it, and
        // they hold the vocabulary of whoever first practised that word.
        prisma.practiceExercise.findFirst({
          where: {
            id: exerciseId,
            OR: [{ userId: me.id }, { document: { userId: me.id, deletedAt: null } }],
          },
        }),
        // Scoped by user: an attempt cannot be filed against someone else's session.
        prisma.practiceSession.findFirst({ where: { id: practiceSessionId, userId: me.id } }),
      ]);

      if (!exercise || !session) throw AppError.notFound('We cannot find that exercise.');

      const payload = exercise.payloadJson as Record<string, unknown>;
      const expected =
        exercise.type === 'COMPREHENSION_MCQ'
          ? (payload.options as string[] | undefined)?.[payload.correctIndex as number]
          : (payload.word as string | undefined);

      // Spelling is marked letter by letter. Telling someone who typed seven
      // of eight letters correctly that they were simply "wrong" is useless
      // feedback, and a near miss should not reset the schedule either.
      const spelling =
        exercise.type === 'SPELLING' && typeof expected === 'string'
          ? checkSpelling(expected, response)
          : null;

      const isCorrect = spelling
        ? spelling.verdict !== 'incorrect'
        : typeof expected === 'string' &&
          expected.trim().toLowerCase() === response.trim().toLowerCase();

      // The grade is derived here, not accepted from the client, so the
      // schedule cannot be nudged by a crafted request.
      const quality: Quality = spelling
        ? spellingQuality(spelling.verdict, timeMs)
        : qualityFrom(isCorrect, timeMs);

      let nextDueAt: Date | null = null;
      let intervalDays: number | null = null;

      if (exercise.type === 'WORD_RECOGNITION' || exercise.type === 'SPELLING') {
        const word = String(payload.word ?? exercise.prompt).toLowerCase();
        const existing = await prisma.wordDifficulty.findUnique({
          where: { userId_word: { userId: me.id, word } },
        });

        const updated = review(
          existing
            ? {
                easeFactor: existing.easeFactor,
                intervalDays: existing.intervalDays,
                repetitions: existing.repetitions,
                lapses: existing.lapses,
              }
            : INITIAL_SCHEDULE,
          quality,
        );

        nextDueAt = nextDueDate(updated.intervalDays);
        intervalDays = updated.intervalDays;

        await prisma.wordDifficulty.upsert({
          where: { userId_word: { userId: me.id, word } },
          create: { userId: me.id, word, ...updated, dueAt: nextDueAt, lastResult: quality },
          update: { ...updated, dueAt: nextDueAt, lastResult: quality },
        });
      }

      await prisma.$transaction([
        prisma.practiceAttempt.create({
          data: {
            userId: me.id,
            exerciseId,
            practiceSessionId,
            response,
            isCorrect,
            timeMs,
          },
        }),
        prisma.practiceSession.update({
          where: { id: practiceSessionId },
          data: { correctCount: { increment: isCorrect ? 1 : 0 } },
        }),
      ]);

      res.json({
        isCorrect,
        correctAnswer: expected ?? null,
        spelling,
        nextDueAt: nextDueAt?.toISOString() ?? null,
        intervalDays,
        returnsIn: intervalDays === null ? null : describeInterval(intervalDays),
      });
    }),
  );

  router.post(
    '/sessions/:id/finish',
    handler(async (req, res) => {
      const me = currentUser(req);
      const id = req.params.id as string;

      const session = await prisma.practiceSession.findFirst({ where: { id, userId: me.id } });
      if (!session) throw AppError.notFound('We cannot find that practice session.');

      const attempts = await prisma.practiceAttempt.count({ where: { practiceSessionId: id } });
      const correct = await prisma.practiceAttempt.count({
        where: { practiceSessionId: id, isCorrect: true },
      });

      const updated = await prisma.practiceSession.update({
        where: { id },
        data: {
          endedAt: new Date(),
          exerciseCount: attempts,
          correctCount: correct,
          scorePercent: attempts === 0 ? null : Math.round((correct / attempts) * 100),
        },
      });

      res.json({
        id: updated.id,
        startedAt: updated.startedAt.toISOString(),
        endedAt: updated.endedAt?.toISOString() ?? null,
        exerciseCount: updated.exerciseCount,
        correctCount: updated.correctCount,
        scorePercent: updated.scorePercent,
      });
    }),
  );

  return router;
}
