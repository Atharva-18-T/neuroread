import { z } from 'zod';
import { MAX_DOCUMENT_CHARS } from '../constants.js';

export const SOURCE_TYPES = ['PASTE', 'PDF', 'DOCX', 'TXT', 'IMAGE'] as const;
export const DOC_STATUSES = ['PENDING', 'PROCESSING', 'READY', 'FAILED'] as const;
export const VERSION_KINDS = ['ORIGINAL', 'SIMPLIFIED', 'SUMMARY'] as const;

export const readabilitySchema = z.object({
  fleschReadingEase: z.number(),
  fleschKincaidGrade: z.number(),
});

/**
 * POST /api/documents
 *
 * Extraction and OCR run in the browser (plan section 5), so the server only
 * ever receives text. `sourceType` records where that text came from, for the
 * library UI and for the report's results chapter.
 */
export const createDocumentRequestSchema = z.object({
  title: z.string().trim().min(1).max(200),
  text: z.string().min(1).max(MAX_DOCUMENT_CHARS),
  sourceType: z.enum(SOURCE_TYPES),
  originalFilename: z.string().max(255).nullable().optional(),
  mimeType: z.string().max(127).nullable().optional(),
  sizeBytes: z.number().int().nonnegative().nullable().optional(),
  pageCount: z.number().int().positive().nullable().optional(),
  language: z.string().max(16).default('en'),
});

export const updateDocumentRequestSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  text: z.string().min(1).max(MAX_DOCUMENT_CHARS).optional(),
});

export const documentSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  sourceType: z.enum(SOURCE_TYPES),
  status: z.enum(DOC_STATUSES),
  wordCount: z.number().int(),
  charCount: z.number().int(),
  fleschKincaidGrade: z.number().nullable(),
  percentComplete: z.number().min(0).max(100),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const documentDetailSchema = documentSummarySchema.extend({
  extractedText: z.string(),
  language: z.string(),
  pageCount: z.number().int().nullable(),
  fleschReadingEase: z.number().nullable(),
  errorMessage: z.string().nullable(),
});

export const listDocumentsQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  sort: z.enum(['recent', 'title', 'grade']).default('recent'),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createVersionRequestSchema = z.object({
  kind: z.enum(VERSION_KINDS),
  text: z.string().min(1).max(MAX_DOCUMENT_CHARS),
  provider: z.string().max(40).nullable().optional(),
  model: z.string().max(80).nullable().optional(),
});

export const annotationSchema = z.object({
  id: z.string(),
  documentId: z.string(),
  startOffset: z.number().int().nonnegative(),
  endOffset: z.number().int().nonnegative(),
  quotedText: z.string(),
  color: z.string(),
  note: z.string().nullable(),
  createdAt: z.string(),
});

export const createAnnotationRequestSchema = z
  .object({
    documentId: z.string().min(1),
    startOffset: z.number().int().nonnegative(),
    endOffset: z.number().int().nonnegative(),
    quotedText: z.string().min(1).max(2000),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    note: z.string().max(2000).nullable().optional(),
  })
  .refine((v) => v.endOffset > v.startOffset, {
    message: 'endOffset must be greater than startOffset',
    path: ['endOffset'],
  });

export type SourceType = (typeof SOURCE_TYPES)[number];
export type DocStatus = (typeof DOC_STATUSES)[number];
export type VersionKind = (typeof VERSION_KINDS)[number];
export type Readability = z.infer<typeof readabilitySchema>;
export type CreateDocumentRequest = z.infer<typeof createDocumentRequestSchema>;
export type UpdateDocumentRequest = z.infer<typeof updateDocumentRequestSchema>;
export type DocumentSummary = z.infer<typeof documentSummarySchema>;
export type DocumentDetail = z.infer<typeof documentDetailSchema>;
export type ListDocumentsQuery = z.infer<typeof listDocumentsQuerySchema>;
export type CreateVersionRequest = z.infer<typeof createVersionRequestSchema>;
export type Annotation = z.infer<typeof annotationSchema>;
export type CreateAnnotationRequest = z.infer<typeof createAnnotationRequestSchema>;
