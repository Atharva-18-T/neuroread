import { z } from 'zod';

/**
 * GET /api/analytics/summary
 *
 * Every field is an aggregate over the authenticated user's own saved rows.
 * Section 12 of the brief forbids placeholder numbers, so `hasAnyActivity`
 * exists to let the UI show a real empty state instead of a row of zeroes
 * pretending to be data.
 */
export const analyticsSummarySchema = z.object({
  hasAnyActivity: z.boolean(),
  totalReadingSeconds: z.number().int(),
  documentsOpened: z.number().int(),
  sessionsCompleted: z.number().int(),
  averageWpm: z.number().nullable(),
  practiceAttempts: z.number().int(),
  practiceAccuracyPercent: z.number().nullable(),
  streakDays: z.number().int(),
  /** E1: mean grade-level drop across this user's simplified versions. */
  averageGradeReduction: z.number().nullable(),
});

export const analyticsTimelineQuerySchema = z.object({
  days: z.coerce.number().int().min(7).max(365).default(30),
});

export const analyticsTimelinePointSchema = z.object({
  date: z.string(),
  readingSeconds: z.number().int(),
  wordsRead: z.number().int(),
  wpm: z.number().nullable(),
  practiceAttempts: z.number().int(),
  practiceAccuracyPercent: z.number().nullable(),
});

export const analyticsTimelineSchema = z.object({
  points: z.array(analyticsTimelinePointSchema),
});

export type AnalyticsSummary = z.infer<typeof analyticsSummarySchema>;
export type AnalyticsTimelineQuery = z.infer<typeof analyticsTimelineQuerySchema>;
export type AnalyticsTimelinePoint = z.infer<typeof analyticsTimelinePointSchema>;
export type AnalyticsTimeline = z.infer<typeof analyticsTimelineSchema>;
