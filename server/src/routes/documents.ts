import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import {
  analyzeText,
  createDocumentRequestSchema,
  createVersionRequestSchema,
  listDocumentsQuerySchema,
  scoreReadability,
  updateDocumentRequestSchema,
  type DocumentDetail,
  type DocumentSummary,
} from '@neuroread/shared';
import { prisma } from '../db.js';
import { AppError } from '../http/errors.js';
import {
  currentUser,
  handler,
  requireAuth,
  validateBody,
  validateQuery,
} from '../http/middleware.js';

type DocumentRow = Prisma.DocumentGetPayload<{
  include: { readingProgress: true };
}>;

/** Derived columns are computed here and nowhere else, so they cannot disagree with the text. */
function derivedFrom(text: string) {
  const stats = analyzeText(text);
  const readability = scoreReadability(text);

  return {
    charCount: stats.characters,
    wordCount: stats.words,
    fleschReadingEase: readability.fleschReadingEase,
    fleschKincaidGrade: readability.fleschKincaidGrade,
  };
}

function toSummary(doc: DocumentRow): DocumentSummary {
  return {
    id: doc.id,
    title: doc.title,
    sourceType: doc.sourceType,
    status: doc.status,
    wordCount: doc.wordCount,
    charCount: doc.charCount,
    fleschKincaidGrade: doc.fleschKincaidGrade,
    percentComplete: doc.readingProgress[0]?.percentComplete ?? 0,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function toDetail(doc: DocumentRow): DocumentDetail {
  return {
    ...toSummary(doc),
    extractedText: doc.extractedText,
    language: doc.language,
    pageCount: doc.pageCount,
    fleschReadingEase: doc.fleschReadingEase,
    errorMessage: doc.errorMessage,
  };
}

export function documentsRouter(): Router {
  const router = Router();

  router.use(requireAuth);

  router.get(
    '/',
    validateQuery(listDocumentsQuerySchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const { search, sort, cursor, limit } = req.query as unknown as {
        search?: string;
        sort: 'recent' | 'title' | 'grade';
        cursor?: string;
        limit: number;
      };

      const where: Prisma.DocumentWhereInput = {
        userId: me.id,
        deletedAt: null,
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: 'insensitive' } },
                { extractedText: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      };

      const orderBy: Prisma.DocumentOrderByWithRelationInput =
        sort === 'title'
          ? { title: 'asc' }
          : sort === 'grade'
            ? { fleschKincaidGrade: 'asc' }
            : { updatedAt: 'desc' };

      const rows = await prisma.document.findMany({
        where,
        orderBy: [orderBy, { id: 'asc' }],
        include: { readingProgress: { where: { userId: me.id }, take: 1 } },
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });

      const hasMore = rows.length > limit;
      const page = hasMore ? rows.slice(0, limit) : rows;

      res.json({
        documents: page.map(toSummary),
        nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
      });
    }),
  );

  router.post(
    '/',
    validateBody(createDocumentRequestSchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const body = req.body as {
        title: string;
        text: string;
        sourceType: 'PASTE' | 'PDF' | 'DOCX' | 'TXT' | 'IMAGE';
        originalFilename?: string | null;
        mimeType?: string | null;
        sizeBytes?: number | null;
        pageCount?: number | null;
        language: string;
      };

      const doc = await prisma.document.create({
        data: {
          userId: me.id,
          title: body.title,
          sourceType: body.sourceType,
          originalFilename: body.originalFilename ?? null,
          mimeType: body.mimeType ?? null,
          sizeBytes: body.sizeBytes ?? null,
          pageCount: body.pageCount ?? null,
          language: body.language,
          extractedText: body.text,
          status: 'READY',
          ...derivedFrom(body.text),
          // The unmodified text is kept as a version from the start, so the
          // original is still there after a simplified version is saved.
          versions: {
            create: {
              kind: 'ORIGINAL',
              text: body.text,
              fleschKincaidGrade: derivedFrom(body.text).fleschKincaidGrade,
            },
          },
        },
        include: { readingProgress: { where: { userId: me.id }, take: 1 } },
      });

      res.status(201).json(toDetail(doc));
    }),
  );

  /**
   * Every single-document route loads through this: scoped by userId, so
   * another user's id is indistinguishable from one that does not exist.
   * A 403 here would confirm the id is real.
   */
  async function loadOwned(userId: string, id: string): Promise<DocumentRow> {
    const doc = await prisma.document.findFirst({
      where: { id, userId, deletedAt: null },
      include: { readingProgress: { where: { userId }, take: 1 } },
    });
    if (!doc) throw AppError.notFound('We cannot find that document.');
    return doc;
  }

  router.get(
    '/:id',
    handler(async (req, res) => {
      const me = currentUser(req);
      res.json(toDetail(await loadOwned(me.id, req.params.id as string)));
    }),
  );

  router.patch(
    '/:id',
    validateBody(updateDocumentRequestSchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const id = req.params.id as string;
      await loadOwned(me.id, id);

      const { title, text } = req.body as { title?: string; text?: string };

      const updated = await prisma.document.update({
        where: { id },
        data: {
          ...(title !== undefined ? { title } : {}),
          ...(text !== undefined ? { extractedText: text, ...derivedFrom(text) } : {}),
        },
        include: { readingProgress: { where: { userId: me.id }, take: 1 } },
      });

      res.json(toDetail(updated));
    }),
  );

  router.delete(
    '/:id',
    handler(async (req, res) => {
      const me = currentUser(req);
      const id = req.params.id as string;
      await loadOwned(me.id, id);

      // Hard delete: the brief promises deletion means deletion, and cascades
      // take the versions, sessions, annotations and progress with it.
      await prisma.document.delete({ where: { id } });

      res.status(204).end();
    }),
  );

  router.get(
    '/:id/versions',
    handler(async (req, res) => {
      const me = currentUser(req);
      const id = req.params.id as string;
      await loadOwned(me.id, id);

      const versions = await prisma.documentVersion.findMany({
        where: { documentId: id },
        orderBy: { createdAt: 'desc' },
      });

      res.json({
        versions: versions.map((v) => ({
          id: v.id,
          kind: v.kind,
          text: v.text,
          provider: v.provider,
          model: v.model,
          fleschKincaidGrade: v.fleschKincaidGrade,
          createdAt: v.createdAt.toISOString(),
        })),
      });
    }),
  );

  router.post(
    '/:id/versions',
    validateBody(createVersionRequestSchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const id = req.params.id as string;
      await loadOwned(me.id, id);

      const body = req.body as {
        kind: 'ORIGINAL' | 'SIMPLIFIED' | 'SUMMARY';
        text: string;
        provider?: string | null;
        model?: string | null;
      };

      const version = await prisma.documentVersion.create({
        data: {
          documentId: id,
          kind: body.kind,
          text: body.text,
          provider: body.provider ?? null,
          model: body.model ?? null,
          fleschKincaidGrade: scoreReadability(body.text).fleschKincaidGrade,
        },
      });

      res.status(201).json({
        id: version.id,
        kind: version.kind,
        text: version.text,
        provider: version.provider,
        model: version.model,
        fleschKincaidGrade: version.fleschKincaidGrade,
        createdAt: version.createdAt.toISOString(),
      });
    }),
  );

  return router;
}
