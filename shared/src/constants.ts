/**
 * Values the brief pins, in one place so client, server and tests cannot drift.
 */

/** Open decision 4: supported upload formats and size cap. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const ACCEPTED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
] as const;

export const ACCEPTED_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export const ACCEPTED_MIME_TYPES = [
  ...ACCEPTED_DOCUMENT_MIME_TYPES,
  ...ACCEPTED_IMAGE_MIME_TYPES,
] as const;

/** A single document's extracted text. Guards both the editor and the DB. */
export const MAX_DOCUMENT_CHARS = 500_000;

/** Upper bound on text sent to the AI provider in one request. */
export const MAX_AI_INPUT_CHARS = 8_000;

/**
 * Reader presentation defaults.
 *
 * Section 6 of the brief: do not assume one font or colour suits every
 * dyslexic reader. These are starting points the user is expected to change,
 * not recommendations.
 */
export const READER_FONT_FAMILIES = [
  'Atkinson Hyperlegible',
  'Lexend',
  'OpenDyslexic',
  'Verdana',
  'Georgia',
  'System default',
] as const;

export const READER_THEMES = ['LIGHT', 'DARK', 'SEPIA', 'HIGH_CONTRAST', 'CUSTOM'] as const;

export const HIGHLIGHT_MODES = ['WORD', 'SENTENCE'] as const;

export const READER_LIMITS = {
  fontSizePx: { min: 12, max: 48, default: 20 },
  lineHeight: { min: 1.0, max: 3.0, default: 1.8 },
  letterSpacingEm: { min: 0, max: 0.5, default: 0.05 },
  wordSpacingEm: { min: 0, max: 1, default: 0.16 },
  paragraphSpacingPx: { min: 0, max: 64, default: 24 },
  textWidthCh: { min: 40, max: 100, default: 66 },
  rulerHeightPx: { min: 24, max: 120, default: 48 },
  rulerOpacity: { min: 0, max: 1, default: 0.15 },
  speechRate: { min: 0.5, max: 2.0, default: 1.0 },
  speechPitch: { min: 0.5, max: 2.0, default: 1.0 },
} as const;

/** WCAG 2.2 AA thresholds, used by the contrast-aware theme picker (E5). */
export const CONTRAST_AA_NORMAL_TEXT = 4.5;
export const CONTRAST_AA_LARGE_TEXT = 3.0;

/** SM-2 scheduler bounds (E2, plan section 9.2). */
export const SM2_MIN_EASE_FACTOR = 1.3;
export const SM2_INITIAL_EASE_FACTOR = 2.5;
export const SM2_PASSING_QUALITY = 3;
