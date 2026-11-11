import { describe, expect, it } from 'vitest';
import { checkSpelling, letterDistance, spellingQuality } from './spelling.js';
import { evaluateBadges, dailyGoalProgress, earnedCount, type RewardFacts } from './rewards.js';

describe('letterDistance', () => {
  it('counts single-letter edits', () => {
    expect(letterDistance('cat', 'cat')).toBe(0);
    expect(letterDistance('cat', 'cot')).toBe(1);
    expect(letterDistance('cat', 'cart')).toBe(1);
  });
});

describe('checkSpelling', () => {
  it('accepts an exact answer', () => {
    const result = checkSpelling('thorough', 'thorough');
    expect(result.verdict).toBe('correct');
    expect(result.letters.every((entry) => entry.correct)).toBe(true);
  });

  it('ignores case and surrounding space', () => {
    expect(checkSpelling('thorough', '  Thorough ').verdict).toBe('correct');
  });

  it('calls a one-letter slip nearly, not wrong', () => {
    // Someone who typed seven of eight letters correctly has not failed.
    const result = checkSpelling('thorough', 'thorugh');
    expect(result.verdict).toBe('nearly');
    expect(result.message).toContain('close');
  });

  it('is stricter about short words, where two letters is most of the word', () => {
    expect(checkSpelling('cat', 'cot').verdict).toBe('nearly');
    expect(checkSpelling('cat', 'dog').verdict).toBe('incorrect');
  });

  it('marks a genuinely different word as incorrect', () => {
    expect(checkSpelling('thorough', 'elephant').verdict).toBe('incorrect');
  });

  it('offers the word in parts when the attempt was well off', () => {
    const result = checkSpelling('condensation', 'kondenshun');
    expect(result.verdict).toBe('incorrect');
    expect(result.message).toContain('‐');
  });

  it('reports a mark for every letter of the target', () => {
    const result = checkSpelling('water', 'wafer');

    expect(result.letters).toHaveLength(5);
    expect(result.letters[2]).toMatchObject({ letter: 't', typed: 'f', correct: false });
  });

  it('copes with an empty attempt rather than throwing', () => {
    const result = checkSpelling('water', '');
    expect(result.verdict).toBe('incorrect');
    expect(result.letters.every((entry) => entry.typed === null)).toBe(true);
  });
});

describe('spellingQuality', () => {
  it('rewards a fast exact answer most', () => {
    expect(spellingQuality('correct', 2_000)).toBe(5);
    expect(spellingQuality('correct', 20_000)).toBe(4);
  });

  it('treats a near miss as a pass, so the streak is not reset', () => {
    expect(spellingQuality('nearly', 5_000)).toBeGreaterThanOrEqual(3);
  });

  it('keeps a wrong answer below the passing grade', () => {
    expect(spellingQuality('incorrect', 3_000)).toBeLessThan(3);
    expect(spellingQuality('incorrect', 30_000)).toBeLessThan(3);
  });
});

describe('dailyGoalProgress', () => {
  it('reports progress toward the goal', () => {
    const progress = dailyGoalProgress(10, 5 * 60);

    expect(progress.minutesToday).toBe(5);
    expect(progress.fraction).toBeCloseTo(0.5, 5);
    expect(progress.met).toBe(false);
    expect(progress.minutesRemaining).toBe(5);
  });

  it('caps at the goal, so overshooting is not a different state', () => {
    const progress = dailyGoalProgress(10, 60 * 60);

    expect(progress.fraction).toBe(1);
    expect(progress.met).toBe(true);
    expect(progress.minutesRemaining).toBe(0);
  });

  it('never divides by zero', () => {
    expect(() => dailyGoalProgress(0, 120)).not.toThrow();
    expect(dailyGoalProgress(0, 120).met).toBe(true);
  });
});

describe('evaluateBadges', () => {
  const nothing: RewardFacts = {
    documentCount: 0,
    sessionsCompleted: 0,
    totalReadingSeconds: 0,
    practiceAttempts: 0,
    wordsTracked: 0,
    streakDays: 0,
    simplifiedCount: 0,
    goalMetToday: false,
  };

  it('awards nothing to a brand new account', () => {
    expect(earnedCount(evaluateBadges(nothing))).toBe(0);
  });

  it('awards the first badge for adding a document', () => {
    const badges = evaluateBadges({ ...nothing, documentCount: 1 });
    expect(badges.find((badge) => badge.id === 'first-document')?.earned).toBe(true);
  });

  it('shows progress toward a badge that is not earned yet', () => {
    const badges = evaluateBadges({ ...nothing, streakDays: 2 });
    const threeDay = badges.find((badge) => badge.id === 'three-day-streak');

    expect(threeDay?.earned).toBe(false);
    expect(threeDay?.progress).toEqual({ current: 2, target: 3 });
  });

  it('does not let progress run past its target', () => {
    const badges = evaluateBadges({ ...nothing, streakDays: 99, documentCount: 99 });

    for (const badge of badges) {
      if (badge.progress) {
        expect(badge.progress.current).toBeLessThanOrEqual(badge.progress.target);
      }
    }
  });

  it('describes every badge in terms of something the reader did', () => {
    for (const badge of evaluateBadges(nothing)) {
      expect(badge.name.length).toBeGreaterThan(0);
      expect(badge.description.length).toBeGreaterThan(0);
      // Nothing here should read as a judgement of the reader.
      expect(badge.description.toLowerCase()).not.toMatch(/good|bad|fast|slow|better|worse/);
    }
  });
});
