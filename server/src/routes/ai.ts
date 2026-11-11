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

  /** Per-user hourly budget, counted from what was actually spent. */
  async function assertWithinBudget(userId: string): Promise<void> {
    const used = await prisma.aiUsageLog.count({
      where: {
        userId,
        status: 'SUCCESS',
        createdAt: { gt: new Date(Date.now() - HOUR_MS) },
      },
    });

    if (used >= config.AI_REQUESTS_PER_HOUR) {
      throw new AppError(
        'RATE_LIMITED',
        `That is ${config.AI_REQUESTS_PER_HOUR} AI requests this hour, which is the limit. ` +
          'Reading, listening and practice all still work.',
      );
    }
  }

  /** Runs one provider call, timing it and recording the outcome either way. */
  async function run<T>(userId: string, kind: AiKind, work: () => Promise<T>): Promise<T> {
    await assertWithinBudget(userId);
    const startedAt = Date.now();

    try {
      const result = await work();
      await recordUsage(userId, kind, 'SUCCESS', Date.now() - startedAt, null);
      return result;
    } catch (cause) {
      const code = cause instanceof AppError ? cause.code : 'INTERNAL';
      await recordUsage(userId, kind, 'ERROR', Date.now() - startedAt, code);
      throw cause;
    }
  }

  async function recordUsage(
    userId: string,
    kind: AiKind,
    status: 'SUCCESS' | 'ERROR' | 'RATE_LIMITED',
    latencyMs: number,
    errorCode: string | null,
  ): Promise<void> {
    // Usage accounting must never be the reason a request fails, and the row
    // deliberately holds no passage text.
    await prisma.aiUsageLog
      .create({
        data: { userId, kind, provider: provider.name, status, latencyMs, errorCode },
      })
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
