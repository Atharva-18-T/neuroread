import { Router } from 'express';
import {
  DEFAULT_READER_PREFERENCES,
  readerPreferencesSchema,
  updatePreferencesRequestSchema,
  type ReaderPreferences,
} from '@neuroread/shared';
import { prisma } from '../db.js';
import { currentUser, handler, requireAuth, validateBody } from '../http/middleware.js';

/**
 * The Prisma row carries exactly the fields of ReaderPreferences plus id,
 * userId and updatedAt. Parsing through the shared schema strips those and
 * proves the two definitions still agree — if a column is renamed on one side
 * only, this throws in tests rather than shipping a silently missing setting.
 */
function toReaderPreferences(row: Record<string, unknown>): ReaderPreferences {
  return readerPreferencesSchema.parse(row);
}

export function preferencesRouter(): Router {
  const router = Router();

  router.use(requireAuth);

  router.get(
    '/',
    handler(async (req, res) => {
      const me = currentUser(req);

      // upsert rather than findUnique: a row created before a later migration
      // added preferences, or a seeded account, should still work.
      const row = await prisma.userPreference.upsert({
        where: { userId: me.id },
        create: { userId: me.id },
        update: {},
      });

      res.json(toReaderPreferences(row));
    }),
  );

  router.put(
    '/',
    validateBody(updatePreferencesRequestSchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const patch = req.body as Partial<ReaderPreferences>;

      const row = await prisma.userPreference.upsert({
        where: { userId: me.id },
        create: { userId: me.id, ...patch },
        update: patch,
      });

      res.json(toReaderPreferences(row));
    }),
  );

  router.post(
    '/reset',
    handler(async (req, res) => {
      const me = currentUser(req);

      const row = await prisma.userPreference.upsert({
        where: { userId: me.id },
        create: { userId: me.id, ...DEFAULT_READER_PREFERENCES },
        update: DEFAULT_READER_PREFERENCES,
      });

      res.json(toReaderPreferences(row));
    }),
  );

  return router;
}
