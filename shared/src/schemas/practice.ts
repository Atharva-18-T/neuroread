import { z } from 'zod';

export const EXERCISE_TYPES = [
  'WORD_RECOGNITION',
  'SYLLABLE_SPLIT',
  'PASSAGE_READ',
  'COMPREHENSION_MCQ',
  'SPELLING',
] as const;

export const EXERCISE_SOURCES = ['SEEDED', 'AI_GENERATED'] as const;

export const exerciseSchema = z.object({
  id: z.string(),
  type: z.enum(EXERCISE_TYPES),
  prompt: z.string(),
  /** Shape depends on `type`; the player narrows it. */
  payload: z.unknown(),
  difficulty: z.number().int().min(1).max(5),
  source: z.enum(EXERCISE_SOURCES),
  documentId: z.string().nullable(),
});

export const startPracticeSessionRequestSchema = z.object({
  types: z.array(z.enum(EXERCISE_TYPES)).min(1).optional(),
  documentId: z.string().min(1).nullable().optional(),
  exerciseCount: z.number().int().min(1).max(30).default(10),
});

/**
 * POST /api/practice/attempts
 *
 * `quality` is the SM-2 grade (0-5) that drives the scheduler (E2). The client
 * derives it from correctness and response time; the server recomputes the
 * schedule so the interval cannot be gamed from the browser.
 */
export const submitAttemptRequestSchema = z.object({
  exerciseId: z.string().min(1),
  practiceSessionId: z.string().min(1),
  response: z.string().max(2000),
  timeMs: z.number().int().nonnegative().max(600_000),
  quality: z.number().int().min(0).max(5),
});

export const attemptResultSchema = z.object({
  isCorrect: z.boolean(),
  correctAnswer: z.string().nullable(),
  /** When the scheduler will next surface this item. */
  nextDueAt: z.string().nullable(),
  intervalDays: z.number().nullable(),
});

export const practiceSessionSummarySchema = z.object({
  id: z.string(),
  startedAt: z.string(),
  endedAt: z.string().nullable(),
  exerciseCount: z.number().int(),
  correctCount: z.number().int(),
  scorePercent: z.number().nullable(),
});

export const dueSummarySchema = z.object({
  dueNow: z.number().int(),
  dueToday: z.number().int(),
  totalTracked: z.number().int(),
  streakDays: z.number().int(),
});

export type ExerciseType = (typeof EXERCISE_TYPES)[number];
export type ExerciseSource = (typeof EXERCISE_SOURCES)[number];
export type Exercise = z.infer<typeof exerciseSchema>;
export type StartPracticeSessionRequest = z.infer<typeof startPracticeSessionRequestSchema>;
export type SubmitAttemptRequest = z.infer<typeof submitAttemptRequestSchema>;
export type AttemptResult = z.infer<typeof attemptResultSchema>;
export type PracticeSessionSummary = z.infer<typeof practiceSessionSummarySchema>;
export type DueSummary = z.infer<typeof dueSummarySchema>;
