import { z } from 'zod';
import { DEFAULT_DAILY_GOAL_MINUTES } from '../practice/rewards.js';
import {
  HIGHLIGHT_MODES,
  READER_FONT_FAMILIES,
  READER_LIMITS as L,
  READER_THEMES,
} from '../constants.js';

const hexColor = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Must be a 6-digit hex colour such as #1a1a1a');

const ranged = (limit: { min: number; max: number }) => z.number().min(limit.min).max(limit.max);

/**
 * Every reader presentation control from section 4.11 of the brief, plus the
 * Tier 1 enhancement toggles (E4 syllables, E12 fixation bold, E11 POS colour).
 */
export const readerPreferencesSchema = z.object({
  fontFamily: z.enum(READER_FONT_FAMILIES),
  fontSizePx: ranged(L.fontSizePx).int(),
  lineHeight: ranged(L.lineHeight),
  letterSpacingEm: ranged(L.letterSpacingEm),
  wordSpacingEm: ranged(L.wordSpacingEm),
  paragraphSpacingPx: ranged(L.paragraphSpacingPx).int(),
  textWidthCh: ranged(L.textWidthCh).int(),

  theme: z.enum(READER_THEMES),
  fgColor: hexColor,
  bgColor: hexColor,

  rulerEnabled: z.boolean(),
  rulerHeightPx: ranged(L.rulerHeightPx).int(),
  rulerOpacity: ranged(L.rulerOpacity),
  rulerTint: hexColor,

  syllableSplit: z.boolean(),
  fixationBold: z.boolean(),
  posColoring: z.boolean(),

  dailyGoalMinutes: z.number().int().min(1).max(240),

  speechRate: ranged(L.speechRate),
  speechPitch: ranged(L.speechPitch),
  speechVoiceUri: z.string().max(200).nullable(),
  highlightMode: z.enum(HIGHLIGHT_MODES),
});

/** PUT /api/preferences accepts any subset. */
export const updatePreferencesRequestSchema = readerPreferencesSchema.partial();

export type ReaderPreferences = z.infer<typeof readerPreferencesSchema>;
export type UpdatePreferencesRequest = z.infer<typeof updatePreferencesRequestSchema>;

export const DEFAULT_READER_PREFERENCES: ReaderPreferences = {
  fontFamily: 'Atkinson Hyperlegible',
  fontSizePx: L.fontSizePx.default,
  lineHeight: L.lineHeight.default,
  letterSpacingEm: L.letterSpacingEm.default,
  wordSpacingEm: L.wordSpacingEm.default,
  paragraphSpacingPx: L.paragraphSpacingPx.default,
  textWidthCh: L.textWidthCh.default,

  theme: 'LIGHT',
  fgColor: '#1f2328',
  bgColor: '#fbf7ef',

  rulerEnabled: false,
  rulerHeightPx: L.rulerHeightPx.default,
  rulerOpacity: L.rulerOpacity.default,
  rulerTint: '#ffd166',

  syllableSplit: false,
  fixationBold: false,
  posColoring: false,

  dailyGoalMinutes: DEFAULT_DAILY_GOAL_MINUTES,

  speechRate: L.speechRate.default,
  speechPitch: L.speechPitch.default,
  speechVoiceUri: null,
  highlightMode: 'SENTENCE',
};
