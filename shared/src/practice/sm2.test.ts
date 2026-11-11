import { describe, expect, it } from 'vitest';
import {
  INITIAL_SCHEDULE,
  describeInterval,
  nextDueDate,
  qualityFrom,
  review,
  type Quality,
  type ScheduleState,
} from './sm2.js';

describe('qualityFrom', () => {
  it('grades a fast correct answer highest', () => {
    expect(qualityFrom(true, 1_500)).toBe(5);
  });

  it('grades a slow correct answer lower, because speed stands in for confidence', () => {
    expect(qualityFrom(true, 5_000)).toBe(4);
    expect(qualityFrom(true, 20_000)).toBe(3);
  });

  it('keeps every wrong answer below the passing grade', () => {
    for (const ms of [500, 5_000, 10_000, 60_000]) {
      expect(qualityFrom(false, ms)).toBeLessThan(3);
    }
  });

  it('grades a long wrong answer worse than a quick one', () => {
    expect(qualityFrom(false, 20_000)).toBeLessThan(qualityFrom(false, 1_000));
  });
});

describe('review', () => {
  it('schedules a first success one day out', () => {
    const next = review(INITIAL_SCHEDULE, 4);
    expect(next.repetitions).toBe(1);
    expect(next.intervalDays).toBe(1);
  });

  it('schedules a second success six days out', () => {
    const next = review(review(INITIAL_SCHEDULE, 4), 4);
    expect(next.repetitions).toBe(2);
    expect(next.intervalDays).toBe(6);
  });

  it('multiplies by the ease factor from the third success onwards', () => {
    const third = review(review(review(INITIAL_SCHEDULE, 4), 4), 4);
    // Two reviews at q=4 leave EF at 2.5, so 6 × 2.5 = 15.
    expect(third.repetitions).toBe(3);
    expect(third.intervalDays).toBe(15);
  });

  it('leaves the ease factor alone at quality 4', () => {
    expect(review(INITIAL_SCHEDULE, 4).easeFactor).toBe(2.5);
  });

  it('raises the ease factor for an easy answer and lowers it for a hard one', () => {
    expect(review(INITIAL_SCHEDULE, 5).easeFactor).toBeGreaterThan(2.5);
    expect(review(INITIAL_SCHEDULE, 3).easeFactor).toBeLessThan(2.5);
  });

  it('never lets the ease factor fall below 1.3', () => {
    let state: ScheduleState = INITIAL_SCHEDULE;
    for (let i = 0; i < 20; i += 1) state = review(state, 0);

    expect(state.easeFactor).toBe(1.3);
  });

  it('sends a forgotten word back to one day and clears the streak', () => {
    const learned = review(review(review(INITIAL_SCHEDULE, 5), 5), 5);
    expect(learned.intervalDays).toBeGreaterThan(6);

    const forgotten = review(learned, 1);
    expect(forgotten.intervalDays).toBe(1);
    expect(forgotten.repetitions).toBe(0);
  });

  it('counts a lapse only for a word that had been learned', () => {
    // Failing on first sight is not forgetting.
    expect(review(INITIAL_SCHEDULE, 0).lapses).toBe(0);

    const learned = review(INITIAL_SCHEDULE, 4);
    expect(review(learned, 0).lapses).toBe(1);
  });

  it('keeps intervals growing for a word answered well every time', () => {
    let state: ScheduleState = INITIAL_SCHEDULE;
    const intervals: number[] = [];

    for (let i = 0; i < 6; i += 1) {
      state = review(state, 5);
      intervals.push(state.intervalDays);
    }

    for (let i = 1; i < intervals.length; i += 1) {
      expect(intervals[i]!).toBeGreaterThan(intervals[i - 1]!);
    }
  });

  it('recovers from an impossible stored state instead of repeating for ever', () => {
    // A streak with a zero interval cannot be produced by the algorithm, but
    // seeded rows have carried it. Multiplying by zero would pin the item to
    // tomorrow permanently.
    const inconsistent: ScheduleState = {
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 2,
      lapses: 0,
    };

    expect(review(inconsistent, 4).intervalDays).toBeGreaterThan(1);
  });

  it('holds a difficult word at short intervals rather than letting it escape', () => {
    // Alternating right and wrong: the interval must keep collapsing.
    let state: ScheduleState = INITIAL_SCHEDULE;
    for (const q of [3, 1, 3, 1, 3, 1] as Quality[]) state = review(state, q);

    expect(state.intervalDays).toBe(1);
    expect(state.easeFactor).toBeLessThan(2);
  });
});

describe('nextDueDate', () => {
  it('adds whole days to the given moment', () => {
    const from = new Date('2026-11-11T09:00:00Z');
    expect(nextDueDate(6, from).toISOString()).toBe('2026-11-17T09:00:00.000Z');
  });
});

describe('describeInterval', () => {
  it('reads as something a person would say', () => {
    expect(describeInterval(1)).toBe('tomorrow');
    expect(describeInterval(6)).toBe('in 6 days');
    expect(describeInterval(7)).toBe('in a week');
    expect(describeInterval(15)).toBe('in 2 weeks');
    expect(describeInterval(30)).toBe('in a month');
    expect(describeInterval(90)).toBe('in 3 months');
  });
});
