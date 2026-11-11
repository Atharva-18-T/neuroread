import { Router } from 'express';
import {
  askRequestSchema,
  explainRequestSchema,
  generateQuestionsRequestSchema,
  simplifyRequestSchema,
  summarizeRequestSchema,
} from '@neuroread/shared';
import type { AiKind } from '@prisma/client';
import { prisma } from '../db.js';
import { createProvider } from '../ai/provider.js';
import { AppError } from '../http/errors.js';
import { currentUser, handler, requireAuth, validateBody } from '../http/middleware.js';
import type { Env } from '../env.js';

/**
 * The AI routes.
 *
 * Three things hold for every one of them: the provider key stays on the
 * server, the response is labelled as generated so the UI can never present it
 * as fact, and the call is recorded in AiUsageLog — which is also what the
 * rate limiter counts, so the limit is per user rather than per IP and
 * survives a restart.
 */

const HOUR_MS = 60 * 60 * 1000;

export function aiRouter(config: Env): Router {
  const router = Router();
  const provider = createProvider(config);

  router.use(requireAuth);

  const overBudget = () =>
    new AppError(
      'RATE_LIMITED',
      `That is ${config.AI_REQUESTS_PER_HOUR} AI requests this hour, which is the limit. ` +
        'Reading, listening and practice all still work.',
    );

  /**
   * Runs one provider call against a per-user hourly budget.
   *
   * The budget is **reserved before** the provider is called, not checked
   * before and recorded after. Checking first lets a burst of concurrent
   * requests all pass the check while none of them has been recorded yet, and
   * every one of them then reaches the provider — which on a paid plan is real
   * money and on a free one is the whole quota.
   *
   * So each request writes a PENDING row first, then counts only the rows that
   * were reserved strictly before its own. Exactly the first N in a burst
   * survive, however they interleave.
   */
  async function run<T>(userId: string, kind: AiKind, work: () => Promise<T>): Promise<T> {
    // Counting and reserving happen together, under a lock held for this
    // reader only. Ordering by a sequence number was not enough: the number is
    // handed out before the row is committed, so a request holding a higher
    // one can still run its count while the lower one is invisible, and both
    // proceed. Other readers are not blocked; the lock key is the user.
    const reservation = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;

      const used = await tx.aiUsageLog.count({
        where: {
          userId,
          // A refused request never reached the provider, so it costs nothing
          // and must not count. An errored one did, so it does.
          status: { in: ['PENDING', 'SUCCESS', 'ERROR'] },
          createdAt: { gt: new Date(Date.now() - HOUR_MS) },
        },
      });

      if (used >= config.AI_REQUESTS_PER_HOUR) return null;

      return tx.aiUsageLog.create({
        data: { userId, kind, provider: provider.name, status: 'PENDING', latencyMs: 0 },
      });
    });

    if (!reservation) {
      // Recorded outside the lock, for support and for spotting abuse.
      await prisma.aiUsageLog
        .create({
          data: { userId, kind, provider: provider.name, status: 'RATE_LIMITED', latencyMs: 0 },
        })
        .catch(() => undefined);
      throw overBudget();
    }

    const startedAt = Date.now();

    try {
      const result = await work();
      await settleUsage(reservation.id, 'SUCCESS', Date.now() - startedAt, null);
      return result;
    } catch (cause) {
      const code = cause instanceof AppError ? cause.code : 'INTERNAL';
      await settleUsage(reservation.id, 'ERROR', Date.now() - startedAt, code);
      throw cause;
    }
  }

  /** Closes out a reservation. Never the reason a request fails. */
  async function settleUsage(
    id: string,
    status: 'SUCCESS' | 'ERROR',
    latencyMs: number,
    errorCode: string | null,
  ): Promise<void> {
    await prisma.aiUsageLog
      .update({ where: { id }, data: { status, latencyMs, errorCode } })
      .catch(() => undefined);
  }

  /** Confirms the document belongs to the caller before anything is cached against it. */
  async function ownedDocumentId(userId: string, documentId: unknown): Promise<string | null> {
    if (typeof documentId !== 'string' || documentId === '') return null;

    const found = await prisma.document.findFirst({
      where: { id: documentId, userId, deletedAt: null },
      select: { id: true },
    });
    return found?.id ?? null;
  }

  const envelope = (cached = false) => ({
    generated: true as const,
    provider: provider.name,
    model: provider.model,
    cached,
  });

  router.post(
    '/simplify',
    validateBody(simplifyRequestSchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const { text, targetGrade, documentId } = req.body as {
        text: string;
        targetGrade: number;
        documentId?: string | null;
      };

      const result = await run(me.id, 'SIMPLIFY', () => provider.simplify(text, targetGrade));

      // Cached against the document so the original stays available and a
      // later demo does not need the provider at all.
      const owned = await ownedDocumentId(me.id, documentId);
      if (owned) {
        await prisma.documentVersion.create({
          data: {
            documentId: owned,
            kind: 'SIMPLIFIED',
            text: result.simplifiedText,
            provider: provider.name,
            model: provider.model,
            fleschKincaidGrade: result.simplifiedReadability.fleschKincaidGrade,
          },
        });
      }

      res.json({ ...envelope(), ...result });
    }),
  );

  router.post(
    '/summarize',
    validateBody(summarizeRequestSchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const { text, maxSentences, documentId } = req.body as {
        text: string;
        maxSentences: number;
        documentId?: string | null;
      };

      const summary = await run(me.id, 'SUMMARIZE', () => provider.summarize(text, maxSentences));

      const owned = await ownedDocumentId(me.id, documentId);
      if (owned) {
        await prisma.documentVersion.create({
          data: {
            documentId: owned,
            kind: 'SUMMARY',
            text: summary,
            provider: provider.name,
            model: provider.model,
          },
        });
      }

      res.json({ ...envelope(), summary });
    }),
  );

  router.post(
    '/explain',
    validateBody(explainRequestSchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const { text, target } = req.body as { text: string; target: string };

      const result = await run(me.id, 'EXPLAIN', () => provider.explain(text, target));

      // Looking a word up is the clearest signal that it is hard, so it joins
      // the practice schedule. This is the loop that makes practice be about
      // the reader's own reading rather than a generic word list.
      const word = target
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}'-]/gu, '');
      if (word.length >= 3) {
        await prisma.wordDifficulty
          .upsert({
            where: { userId_word: { userId: me.id, word } },
            create: { userId: me.id, word },
            update: {},
          })
          .catch(() => undefined);
      }

      res.json({ ...envelope(), ...result });
    }),
  );

  router.post(
    '/ask',
    validateBody(askRequestSchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const { text, question, documentId } = req.body as {
        text: string;
        question: string;
        documentId?: string | null;
      };

      const result = await run(me.id, 'ASK', () => provider.ask(text, question));

      // Only stored when the reader has asked for a history to be kept.
      const owned = await ownedDocumentId(me.id, documentId);
      res.json({ ...envelope(), ...result, documentId: owned });
    }),
  );

  router.post(
    '/generate-questions',
    validateBody(generateQuestionsRequestSchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const { text, count, documentId } = req.body as {
        text: string;
        count: number;
        documentId?: string | null;
      };

      const owned = await ownedDocumentId(me.id, documentId);

      // Questions are deterministic for a passage, so a document that already
      // has them needs no provider call at all.
      if (owned) {
        const existing = await prisma.practiceExercise.findMany({
          where: { documentId: owned, type: 'COMPREHENSION_MCQ' },
          take: count,
        });

        if (existing.length >= count) {
          res.json({
            ...envelope(true),
            questions: existing.map((row) => row.payloadJson),
          });
          return;
        }
      }

      const questions = await run(me.id, 'GENERATE_QUESTIONS', () =>
        provider.generateQuestions(text, count),
      );

      if (owned && questions.length > 0) {
        await prisma.practiceExercise.createMany({
          data: questions.map((question) => ({
            userId: me.id,
            documentId: owned,
            type: 'COMPREHENSION_MCQ' as const,
            prompt: question.prompt,
            payloadJson: question,
            difficulty: 2,
            source: 'AI_GENERATED' as const,
          })),
        });
      }

      res.json({ ...envelope(), questions });
    }),
  );

  return router;
}
