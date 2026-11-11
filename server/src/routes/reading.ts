import { Router } from 'express';
import {
  startReadingSessionRequestSchema,
  updateProgressRequestSchema,
  updateReadingSessionRequestSchema,
} from '@neuroread/shared';
import { prisma } from '../db.js';
import { AppError } from '../http/errors.js';
import { currentUser, handler, requireAuth, validateBody } from '../http/middleware.js';

/**
 * Reading sessions and position.
 *
 * Duration and words per minute are computed from the server's own timestamps
 * and never accepted from the browser. Section 12 of the brief requires
 * analytics to come from real saved activity, and a client-supplied duration
 * is not that — it is whatever the client says.
 */

/** Guards against a tab left open overnight counting as nine hours of reading. */
const MAX_PLAUSIBLE_SESSION_SEC = 4 * 60 * 60;

export function readingSessionsRouter(): Router {
  const router = Router();

  router.use(requireAuth);

  router.post(
    '/',
    validateBody(startReadingSessionRequestSchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const { documentId } = req.body as { documentId: string };

      const document = await prisma.document.findFirst({
        where: { id: documentId, userId: me.id, deletedAt: null },
        select: { id: true },
      });
      if (!document) throw AppError.notFound('We cannot find that document.');

      const session = await prisma.readingSession.create({
        data: { userId: me.id, documentId },
      });

      res.status(201).json(serialise(session));
    }),
  );

  router.patch(
    '/:id',
    validateBody(updateReadingSessionRequestSchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const id = req.params.id as string;
      const { wordsRead, completed, finish } = req.body as {
        wordsRead: number;
        completed: boolean;
        finish: boolean;
      };

      const existing = await prisma.readingSession.findFirst({ where: { id, userId: me.id } });
      if (!existing) throw AppError.notFound('We cannot find that reading session.');

      const now = new Date();
      const elapsedSec = Math.round((now.getTime() - existing.startedAt.getTime()) / 1000);
      const durationSec = Math.min(Math.max(0, elapsedSec), MAX_PLAUSIBLE_SESSION_SEC);

      // Words per minute only once there is enough of both to mean anything.
      const wpm =
        durationSec >= 30 && wordsRead >= 20
          ? Math.round((wordsRead / durationSec) * 60)
          : existing.wpm;

      const updated = await prisma.readingSession.update({
        where: { id },
        data: {
          wordsRead: Math.max(existing.wordsRead, wordsRead),
          durationSec,
          wpm,
          completed: completed || existing.completed,
          endedAt: finish ? now : existing.endedAt,
        },
      });

      res.json(serialise(updated));
    }),
  );

  return router;
}

export function progressRouter(): Router {
  const router = Router();

  router.use(requireAuth);

  router.put(
    '/:documentId',
    validateBody(updateProgressRequestSchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const documentId = req.params.documentId as string;
      const { lastCharOffset, lastParagraphIndex, percentComplete } = req.body as {
        lastCharOffset: number;
        lastParagraphIndex: number;
        percentComplete: number;
      };

      const document = await prisma.document.findFirst({
        where: { id: documentId, userId: me.id, deletedAt: null },
        select: { id: true },
      });
      if (!document) throw AppError.notFound('We cannot find that document.');

      const progress = await prisma.readingProgress.upsert({
        where: { userId_documentId: { userId: me.id, documentId } },
        create: { userId: me.id, documentId, lastCharOffset, lastParagraphIndex, percentComplete },
        update: { lastCharOffset, lastParagraphIndex, percentComplete },
      });

      res.json({
        documentId: progress.documentId,
        lastCharOffset: progress.lastCharOffset,
        lastParagraphIndex: progress.lastParagraphIndex,
        percentComplete: progress.percentComplete,
        updatedAt: progress.updatedAt.toISOString(),
      });
    }),
  );

  return router;
}

function serialise(session: {
  id: string;
  documentId: string;
  startedAt: Date;
  endedAt: Date | null;
  durationSec: number;
  wordsRead: number;
  wpm: number | null;
  completed: boolean;
}) {
  return {
    id: session.id,
    documentId: session.documentId,
    startedAt: session.startedAt.toISOString(),
    endedAt: session.endedAt?.toISOString() ?? null,
    durationSec: session.durationSec,
    wordsRead: session.wordsRead,
    wpm: session.wpm,
    completed: session.completed,
  };
}
