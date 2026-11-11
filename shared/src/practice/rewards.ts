/**
 * Daily reading goals and badges.
 *
 * Deliberately gentle. The product exists for people who often find reading
 * discouraging, so nothing here is a streak that punishes a missed day, a
 * comparison with anyone else, or a score that could be read as a verdict on
 * the reader. A goal is a small target you set yourself, and a badge marks
 * something you did.
 */

export const DAILY_GOAL_OPTIONS = [5, 10, 15, 20, 30, 45] as const;
export const DEFAULT_DAILY_GOAL_MINUTES = 10;

export interface DailyGoalProgress {
  goalMinutes: number;
  minutesToday: number;
  /** 0 to 1, capped: overshooting is not a different state. */
  fraction: number;
  met: boolean;
  minutesRemaining: number;
}

export function dailyGoalProgress(goalMinutes: number, secondsToday: number): DailyGoalProgress {
  const minutesToday = Math.floor(secondsToday / 60);
  const safeGoal = Math.max(1, goalMinutes);

  return {
    goalMinutes: safeGoal,
    minutesToday,
    fraction: Math.min(1, minutesToday / safeGoal),
    met: minutesToday >= safeGoal,
    minutesRemaining: Math.max(0, safeGoal - minutesToday),
  };
}

export type BadgeId =
  | 'first-document'
  | 'first-finish'
  | 'first-practice'
  | 'goal-met'
  | 'three-day-streak'
  | 'seven-day-streak'
  | 'hour-of-reading'
  | 'five-documents'
  | 'fifty-words'
  | 'simplifier';

export interface Badge {
  id: BadgeId;
  name: string;
  /** What earns it, in the second person, present tense. */
  description: string;
  earned: boolean;
  /** Progress toward it, when there is something to count. */
  progress?: { current: number; target: number };
}

/** Everything a badge can be awarded from. All of it is the reader's own activity. */
export interface RewardFacts {
  documentCount: number;
  sessionsCompleted: number;
  totalReadingSeconds: number;
  practiceAttempts: number;
  wordsTracked: number;
  streakDays: number;
  simplifiedCount: number;
  goalMetToday: boolean;
}

const HOUR_SECONDS = 60 * 60;

export function evaluateBadges(facts: RewardFacts): Badge[] {
  const badge = (
    id: BadgeId,
    name: string,
    description: string,
    earned: boolean,
    progress?: { current: number; target: number },
  ): Badge => ({ id, name, description, earned, ...(progress ? { progress } : {}) });

  return [
    badge('first-document', 'Getting started', 'Add something to read', facts.documentCount >= 1),
    badge(
      'first-finish',
      'All the way through',
      'Finish reading a document',
      facts.sessionsCompleted >= 1,
    ),
    badge('goal-met', "Today's goal", 'Reach your reading goal for the day', facts.goalMetToday),
    badge('three-day-streak', 'Three days', 'Read on three days in a row', facts.streakDays >= 3, {
      current: Math.min(facts.streakDays, 3),
      target: 3,
    }),
    badge('seven-day-streak', 'A full week', 'Read on seven days in a row', facts.streakDays >= 7, {
      current: Math.min(facts.streakDays, 7),
      target: 7,
    }),
    badge(
      'hour-of-reading',
      'An hour of reading',
      'Read for an hour in total',
      facts.totalReadingSeconds >= HOUR_SECONDS,
      {
        current: Math.min(Math.floor(facts.totalReadingSeconds / 60), 60),
        target: 60,
      },
    ),
    badge(
      'five-documents',
      'A shelf of your own',
      'Collect five documents',
      facts.documentCount >= 5,
      {
        current: Math.min(facts.documentCount, 5),
        target: 5,
      },
    ),
    badge(
      'first-practice',
      'First practice',
      'Finish a practice exercise',
      facts.practiceAttempts >= 1,
    ),
    badge('fifty-words', 'Fifty words', 'Practise fifty times', facts.practiceAttempts >= 50, {
      current: Math.min(facts.practiceAttempts, 50),
      target: 50,
    }),
    badge(
      'simplifier',
      'Put it plainly',
      'Ask for a simpler version of a passage',
      facts.simplifiedCount >= 1,
    ),
  ];
}

export function earnedCount(badges: Badge[]): number {
  return badges.filter((badge) => badge.earned).length;
}
