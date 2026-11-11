import { z } from 'zod';

export const startReadingSessionRequestSchema = z.object({
  documentId: z.string().min(1),
});

/**
 * PATCH /api/reading-sessions/:id
 *
 * The client heartbeats while the reader is open. The server recomputes
 * durationSec and wpm from its own timestamps rather than trusting the client,
 * because section 12 of the brief requires analytics to come from real activity.
 */
export const updateReadingSessionRequestSchema = z.object({
  wordsRead: z.number().int().nonnegative(),
  completed: z.boolean().default(false),
  finish: z.boolean().default(false),
});

export const readingSessionSchema = z.object({
  id: z.string(),
  documentId: z.string(),
  startedAt: z.string(),
  endedAt: z.string().nullable(),
  durationSec: z.number().int(),
  wordsRead: z.number().int(),
  wpm: z.number().nullable(),
  completed: z.boolean(),
});

export const updateProgressRequestSchema = z.object({
  lastCharOffset: z.number().int().nonnegative(),
  lastParagraphIndex: z.number().int().nonnegative(),
  percentComplete: z.number().min(0).max(100),
});

export const readingProgressSchema = z.object({
  documentId: z.string(),
  lastCharOffset: z.number().int(),
  lastParagraphIndex: z.number().int(),
  percentComplete: z.number(),
  updatedAt: z.string(),
});

export type StartReadingSessionRequest = z.infer<typeof startReadingSessionRequestSchema>;
export type UpdateReadingSessionRequest = z.infer<typeof updateReadingSessionRequestSchema>;
export type ReadingSession = z.infer<typeof readingSessionSchema>;
export type UpdateProgressRequest = z.infer<typeof updateProgressRequestSchema>;
export type ReadingProgress = z.infer<typeof readingProgressSchema>;
