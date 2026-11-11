import { Router } from 'express';
import { createAnnotationRequestSchema, type Annotation } from '@neuroread/shared';
import { prisma } from '../db.js';
import { AppError } from '../http/errors.js';
import { currentUser, handler, requireAuth, validateBody } from '../http/middleware.js';

/**
 * Highlights and notes on a document.
 *
 * This endpoint was declared in the shared API map and written up in the API
 * contract before it existed, so anything calling it got a 404 from the
 * catch-all. A documented route that is not there is worse than a missing
 * feature: it is a promise the code does not keep.
 */

type AnnotationRow = {
  id: string;
  documentId: string;
  startOffset: number;
  endOffset: number;
  quotedText: string;
  color: string;
  note: string | null;
  createdAt: Date;
};

function serialise(row: AnnotationRow): Annotation {
  return {
    id: row.id,
    documentId: row.documentId,
    startOffset: row.startOffset,
    endOffset: row.endOffset,
    quotedText: row.quotedText,
    color: row.color,
    note: row.note,
    createdAt: row.createdAt.toISOString(),
  };
}

export function annotationsRouter(): Router {
  const router = Router();

  router.use(requireAuth);

  router.get(
    '/',
    handler(async (req, res) => {
      const me = currentUser(req);
      const documentId = req.query.documentId;

      if (typeof documentId !== 'string' || documentId === '') {
        throw AppError.validation('Which document? Pass a documentId.');
      }

      const rows = await prisma.annotation.findMany({
        // Scoped by user as well as document: an id from elsewhere returns
        // an empty list rather than someone else's highlights.
        where: { userId: me.id, documentId },
        orderBy: { startOffset: 'asc' },
      });

      res.json({ annotations: rows.map(serialise) });
    }),
  );

  router.post(
    '/',
    validateBody(createAnnotationRequestSchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const body = req.body as {
        documentId: string;
        startOffset: number;
        endOffset: number;
        quotedText: string;
        color: string;
        note?: string | null;
      };

      const document = await prisma.document.findFirst({
        where: { id: body.documentId, userId: me.id, deletedAt: null },
        select: { id: true, charCount: true },
      });
      if (!document) throw AppError.notFound('We cannot find that document.');

      // An offset past the end of the text would render as a highlight over
      // nothing, so it is rejected rather than stored.
      if (body.endOffset > document.charCount) {
        throw AppError.validation('That highlight runs past the end of the document.');
      }

      const row = await prisma.annotation.create({
        data: {
          userId: me.id,
          documentId: body.documentId,
          startOffset: body.startOffset,
          endOffset: body.endOffset,
          quotedText: body.quotedText,
          color: body.color,
          note: body.note ?? null,
        },
      });

      res.status(201).json(serialise(row));
    }),
  );

  router.delete(
    '/:id',
    handler(async (req, res) => {
      const me = currentUser(req);
      const id = req.params.id as string;

      // deleteMany scoped by user: someone else's id deletes nothing and is
      // reported as not found, the same as an id that never existed.
      const { count } = await prisma.annotation.deleteMany({ where: { id, userId: me.id } });
      if (count === 0) throw AppError.notFound('We cannot find that highlight.');

      res.status(204).end();
    }),
  );

  return router;
}
