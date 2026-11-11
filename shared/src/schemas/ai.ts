import { z } from 'zod';
import { MAX_AI_INPUT_CHARS } from '../constants.js';
import { readabilitySchema } from './documents.js';

export const AI_KINDS = ['SIMPLIFY', 'SUMMARIZE', 'EXPLAIN', 'ASK', 'GENERATE_QUESTIONS'] as const;

const passageText = z.string().trim().min(1).max(MAX_AI_INPUT_CHARS);

/** Shared by every AI route: the passage, and optionally which document it came from. */
const aiBase = z.object({
  documentId: z.string().min(1).nullable().optional(),
  text: passageText,
});

export const simplifyRequestSchema = aiBase.extend({
  /** Target reading level. The response reports what was actually achieved. */
  targetGrade: z.number().int().min(1).max(12).default(6),
});

export const summarizeRequestSchema = aiBase.extend({
  maxSentences: z.number().int().min(1).max(10).default(3),
});

export const explainRequestSchema = aiBase.extend({
  /** A word or phrase inside `text`, which supplies the surrounding context. */
  target: z.string().trim().min(1).max(200),
});

export const askRequestSchema = aiBase.extend({
  question: z.string().trim().min(1).max(500),
});

export const generateQuestionsRequestSchema = aiBase.extend({
  count: z.number().int().min(1).max(10).default(5),
});

/**
 * Every AI response is explicitly labelled as generated and carries the
 * provider that produced it, so the UI can never present it as authoritative
 * (section 11 of the brief) and "mock" is visible rather than hidden.
 */
const aiEnvelope = z.object({
  generated: z.literal(true),
  provider: z.string(),
  model: z.string().nullable(),
  cached: z.boolean().default(false),
});

export const simplifyResponseSchema = aiEnvelope.extend({
  simplifiedText: z.string(),
  /** E1: measured, not claimed. */
  originalReadability: readabilitySchema,
  simplifiedReadability: readabilitySchema,
});

export const summarizeResponseSchema = aiEnvelope.extend({
  summary: z.string(),
});

export const explainResponseSchema = aiEnvelope.extend({
  explanation: z.string(),
  syllables: z.array(z.string()).optional(),
});

export const askResponseSchema = aiEnvelope.extend({
  answer: z.string(),
  /** True when the passage does not contain enough to answer (section 4.15). */
  groundedInPassage: z.boolean(),
});

export const generatedQuestionSchema = z.object({
  prompt: z.string(),
  options: z.array(z.string()).min(2).max(5),
  correctIndex: z.number().int().nonnegative(),
});

export const generateQuestionsResponseSchema = aiEnvelope.extend({
  questions: z.array(generatedQuestionSchema),
});

export type AiKind = (typeof AI_KINDS)[number];
export type SimplifyRequest = z.infer<typeof simplifyRequestSchema>;
export type SummarizeRequest = z.infer<typeof summarizeRequestSchema>;
export type ExplainRequest = z.infer<typeof explainRequestSchema>;
export type AskRequest = z.infer<typeof askRequestSchema>;
export type GenerateQuestionsRequest = z.infer<typeof generateQuestionsRequestSchema>;
export type SimplifyResponse = z.infer<typeof simplifyResponseSchema>;
export type SummarizeResponse = z.infer<typeof summarizeResponseSchema>;
export type ExplainResponse = z.infer<typeof explainResponseSchema>;
export type AskResponse = z.infer<typeof askResponseSchema>;
export type GeneratedQuestion = z.infer<typeof generatedQuestionSchema>;
export type GenerateQuestionsResponse = z.infer<typeof generateQuestionsResponseSchema>;
