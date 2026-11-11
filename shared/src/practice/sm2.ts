import { SM2_INITIAL_EASE_FACTOR, SM2_MIN_EASE_FACTOR, SM2_PASSING_QUALITY } from '../constants.js';

/**
 * E2 — SM-2 spaced repetition (plan section 9.2).
 *
 * The scheduler behind the practice module. A word the reader found hard comes
 * back tomorrow; one they answered easily comes back in a week, then a month.
 * This is the algorithm from Piotr Wozniak's SuperMemo 2, which is why the
 * constants look arbitrary — they are the published ones.
 *
 * Pure, so the server can recompute a schedule it was sent without trusting
 * the browser, and so the report can describe it without hand-waving.
 */

export interface ScheduleState {
  /** How much the interval grows each time. Never below 1.3, or items pile up. */
  easeFactor: number;
  /** Days until this item is due again. */
  intervalDays: number;
  /** Consecutive successful recalls. Reset to 0 on a lapse. */
  repetitions: number;
  /** How many times this item has been forgotten after being learned. */
  lapses: number;
}

/** Grade for one answer: 0 is no recall at all, 5 is instant and certain. */
export type Quality = 0 | 1 | 2 | 3 | 4 | 5;

export const INITIAL_SCHEDULE: ScheduleState = {
  easeFactor: SM2_INITIAL_EASE_FACTOR,
  intervalDays: 0,
  repetitions: 0,
  lapses: 0,
};

/**
 * Derives the SM-2 grade from what the practice player actually knows:
 * whether the answer was right, and how long it took.
 *
 * Speed stands in for confidence. A correct answer after a long pause means
 * the word was recalled but not comfortably, so it should return sooner than
 * one answered immediately.
 */
export function qualityFrom(isCorrect: boolean, timeMs: number): Quality {
  if (!isCorrect) {
    // Below the passing grade, so all three reset the interval. The distinction
    // is kept because the ease factor drops further the lower the grade.
    if (timeMs > 15_000) return 0;
    if (timeMs > 6_000) return 1;
    return 2;
  }

  if (timeMs <= 3_000) return 5;
  if (timeMs <= 8_000) return 4;
  return 3;
}

/**
 * The SM-2 update.
 *
 *   EF' = EF + (0.1 − (5 − q) × (0.08 + (5 − q) × 0.02)), floored at 1.3
 *   interval = 1 day on the first success, 6 on the second, EF × previous after
 *   a failure resets repetitions and the interval to one day
 */
export function review(state: ScheduleState, quality: Quality): ScheduleState {
  const delta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
  const easeFactor = Math.max(SM2_MIN_EASE_FACTOR, round2(state.easeFactor + delta));

  if (quality < SM2_PASSING_QUALITY) {
    return {
      easeFactor,
      intervalDays: 1,
      repetitions: 0,
      // Only a word that had been learned can be forgotten.
      lapses: state.lapses + (state.repetitions > 0 ? 1 : 0),
    };
  }

  const repetitions = state.repetitions + 1;

  // A stored interval of zero alongside a run of successes is impossible state,
  // but seeded or migrated rows can carry it, and multiplying it by the ease
  // factor leaves it at zero for ever — the item would come back tomorrow no
  // matter how well it was known. Fall back to the second-review interval.
  const previousInterval = Math.max(state.intervalDays, 6);

  const intervalDays =
    repetitions === 1 ? 1 : repetitions === 2 ? 6 : Math.round(previousInterval * easeFactor);

  return { easeFactor, intervalDays, repetitions, lapses: state.lapses };
}

export function nextDueDate(intervalDays: number, from: Date = new Date()): Date {
  return new Date(from.getTime() + intervalDays * 24 * 60 * 60 * 1000);
}

/** Plain-language version of an interval, for the feedback line after an answer. */
export function describeInterval(intervalDays: number): string {
  if (intervalDays <= 1) return 'tomorrow';
  if (intervalDays < 7) return `in ${intervalDays} days`;
  if (intervalDays < 30) {
    const weeks = Math.round(intervalDays / 7);
    return weeks === 1 ? 'in a week' : `in ${weeks} weeks`;
  }
  const months = Math.round(intervalDays / 30);
  return months === 1 ? 'in a month' : `in ${months} months`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
