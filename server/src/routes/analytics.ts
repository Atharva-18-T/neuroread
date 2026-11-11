import { Router } from 'express';
import {
  DEFAULT_DAILY_GOAL_MINUTES,
  analyticsTimelineQuerySchema,
  dailyGoalProgress,
  evaluateBadges,
} from '@neuroread/shared';
import { prisma } from '../db.js';
import { currentUser, handler, requireAuth, validateQuery } from '../http/middleware.js';

/**
 * Analytics (brief section 4.13).
 *
 * Every figure is an aggregate over the caller's own rows. `hasAnyActivity`
 * exists so the UI can show a real empty state — section 12 of the brief
 * treats a chart built from nothing as a failed acceptance criterion, and a
 * new account seeing a row of confident zeroes is exactly that.
 */

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function analyticsRouter(): Router {
  const router = Router();

  router.use(requireAuth);

  router.get(
    '/summary',
    handler(async (req, res) => {
      const me = currentUser(req);

      const [sessions, documentsOpened, attempts, correct, simplified] = await Promise.all([
        prisma.readingSession.findMany({
          where: { userId: me.id },
          select: {
            durationSec: true,
            wordsRead: true,
            wpm: true,
            completed: true,
            startedAt: true,
          },
        }),
        prisma.document.count({ where: { userId: me.id, deletedAt: null } }),
        prisma.practiceAttempt.count({ where: { userId: me.id } }),
        prisma.practiceAttempt.count({ where: { userId: me.id, isCorrect: true } }),
        prisma.documentVersion.findMany({
          where: {
            kind: 'SIMPLIFIED',
            document: { userId: me.id },
            fleschKincaidGrade: { not: null },
          },
          select: { fleschKincaidGrade: true, document: { select: { fleschKincaidGrade: true } } },
        }),
      ]);

      const totalReadingSeconds = sessions.reduce((sum, s) => sum + s.durationSec, 0);
      const paced = sessions.filter((s) => s.wpm !== null);

      // E1 as a headline number: how much simpler the simplified versions came
      // out, averaged across everything this reader has simplified.
      const drops = simplified
        .map((version) =>
          version.document.fleschKincaidGrade === null || version.fleschKincaidGrade === null
            ? null
            : version.document.fleschKincaidGrade - version.fleschKincaidGrade,
        )
        .filter((drop): drop is number => drop !== null);

      res.json({
        hasAnyActivity: sessions.length > 0 || attempts > 0 || documentsOpened > 0,
        totalReadingSeconds,
        documentsOpened,
        sessionsCompleted: sessions.filter((s) => s.completed).length,
        averageWpm:
          paced.length === 0
            ? null
            : Math.round(paced.reduce((sum, s) => sum + (s.wpm ?? 0), 0) / paced.length),
        practiceAttempts: attempts,
        practiceAccuracyPercent: attempts === 0 ? null : Math.round((correct / attempts) * 100),
        streakDays: countStreak(sessions.map((s) => s.startedAt)),
        averageGradeReduction:
          drops.length === 0
            ? null
            : Math.round((drops.reduce((sum, drop) => sum + drop, 0) / drops.length) * 10) / 10,
      });
    }),
  );

  router.get(
    '/timeline',
    validateQuery(analyticsTimelineQuerySchema),
    handler(async (req, res) => {
      const me = currentUser(req);
      const { days } = req.query as unknown as { days: number };

      const since = new Date();
      since.setDate(since.getDate() - days);
      since.setHours(0, 0, 0, 0);

      const [sessions, attempts] = await Promise.all([
        prisma.readingSession.findMany({
          where: { userId: me.id, startedAt: { gte: since } },
          select: { startedAt: true, durationSec: true, wordsRead: true, wpm: true },
        }),
        prisma.practiceAttempt.findMany({
          where: { userId: me.id, attemptedAt: { gte: since } },
          select: { attemptedAt: true, isCorrect: true },
        }),
      ]);

      const byDay = new Map<
        string,
        {
          readingSeconds: number;
          wordsRead: number;
          wpmTotal: number;
          wpmCount: number;
          attempts: number;
          correct: number;
        }
      >();

      const emptyDay = () => ({
        readingSeconds: 0,
        wordsRead: 0,
        wpmTotal: 0,
        wpmCount: 0,
        attempts: 0,
        correct: 0,
      });

      // Every day in the range is present, including the ones with nothing on
      // them: a gap in a chart is information, and dropping empty days would
      // silently redraw the shape of someone's week.
      for (let i = 0; i <= days; i += 1) {
        const date = new Date(since);
        date.setDate(date.getDate() + i);
        byDay.set(dayKey(date), emptyDay());
      }

      for (const session of sessions) {
        const entry = byDay.get(dayKey(session.startedAt));
        if (!entry) continue;
        entry.readingSeconds += session.durationSec;
        entry.wordsRead += session.wordsRead;
        if (session.wpm !== null) {
          entry.wpmTotal += session.wpm;
          entry.wpmCount += 1;
        }
      }

      for (const attempt of attempts) {
        const entry = byDay.get(dayKey(attempt.attemptedAt));
        if (!entry) continue;
        entry.attempts += 1;
        if (attempt.isCorrect) entry.correct += 1;
      }

      res.json({
        points: [...byDay.entries()].map(([date, entry]) => ({
          date,
          readingSeconds: entry.readingSeconds,
          wordsRead: entry.wordsRead,
          wpm: entry.wpmCount === 0 ? null : Math.round(entry.wpmTotal / entry.wpmCount),
          practiceAttempts: entry.attempts,
          practiceAccuracyPercent:
            entry.attempts === 0 ? null : Math.round((entry.correct / entry.attempts) * 100),
        })),
      });
    }),
  );

  /**
   * Today's goal and the badges earned so far.
   *
   * Everything is derived from the reader's own rows on the way out rather
   * than stored, so a badge cannot drift out of step with what actually
   * happened, and nothing has to be backfilled when a badge is added.
   */
  router.get(
    '/rewards',
    handler(async (req, res) => {
      const me = currentUser(req);

      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);

      const [
        preference,
        todaySessions,
        allSessions,
        documentCount,
        practiceAttempts,
        wordsTracked,
        simplifiedCount,
      ] = await Promise.all([
        prisma.userPreference.findUnique({ where: { userId: me.id } }),
        prisma.readingSession.findMany({
          where: { userId: me.id, startedAt: { gte: startOfToday } },
          select: { durationSec: true },
        }),
        prisma.readingSession.findMany({
          where: { userId: me.id },
          select: { durationSec: true, completed: true, startedAt: true },
        }),
        prisma.document.count({ where: { userId: me.id, deletedAt: null } }),
        prisma.practiceAttempt.count({ where: { userId: me.id } }),
        prisma.wordDifficulty.count({ where: { userId: me.id } }),
        prisma.documentVersion.count({
          where: { kind: 'SIMPLIFIED', document: { userId: me.id } },
        }),
      ]);

      const secondsToday = todaySessions.reduce((sum, session) => sum + session.durationSec, 0);
      const goal = dailyGoalProgress(
        preference?.dailyGoalMinutes ?? DEFAULT_DAILY_GOAL_MINUTES,
        secondsToday,
      );

      const badges = evaluateBadges({
        documentCount,
        sessionsCompleted: allSessions.filter((session) => session.completed).length,
        totalReadingSeconds: allSessions.reduce((sum, session) => sum + session.durationSec, 0),
        practiceAttempts,
        wordsTracked,
        streakDays: countStreak(allSessions.map((session) => session.startedAt)),
        simplifiedCount,
        goalMetToday: goal.met,
      });

      res.json({ goal, badges });
    }),
  );

  return router;
}

function countStreak(dates: Date[]): number {
  const days = new Set(dates.map(dayKey));
  if (days.size === 0) return 0;

  let streak = 0;
  const cursor = new Date();
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);

  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
