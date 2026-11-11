import { useQuery } from '@tanstack/react-query';
import { API, earnedCount, type Badge, type DailyGoalProgress } from '@neuroread/shared';
import { api } from '../lib/api.js';

interface RewardsResponse {
  goal: DailyGoalProgress;
  badges: Badge[];
}

/**
 * Today's goal and the badges earned.
 *
 * Kept gentle on purpose. A missed day is not a failure state, nothing is
 * compared with anyone else, and no badge is phrased as a judgement of the
 * reader — each one names something they did. The goal is theirs to set, in
 * reading settings.
 */
export function RewardsPanel() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['analytics', 'rewards'],
    queryFn: () => api<RewardsResponse>(API.analytics.rewards),
  });

  if (isPending || isError || !data) return null;

  const { goal, badges } = data;
  const earned = earnedCount(badges);
  const nextUp = badges.filter((badge) => !badge.earned && badge.progress).slice(0, 2);

  return (
    <div className="flex flex-wrap gap-6 mb-7">
      <section aria-labelledby="goal-heading" className="card flex-[999_1_340px] min-w-0">
        <h2 id="goal-heading" className="text-lg font-semibold mb-3">
          Today&rsquo;s reading goal
        </h2>

        <div className="flex flex-wrap items-baseline gap-2 mb-3">
          <span className="text-4xl font-bold text-accent leading-none">{goal.minutesToday}</span>
          <span className="text-muted">of {goal.goalMinutes} minutes</span>
        </div>

        <div
          className="h-3 bg-bg rounded-full overflow-hidden mb-3"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={goal.goalMinutes}
          aria-valuenow={goal.minutesToday}
          aria-label={`${goal.minutesToday} of ${goal.goalMinutes} minutes read today`}
        >
          <div
            className="h-full transition-all"
            style={{
              width: `${goal.fraction * 100}%`,
              background: goal.met ? 'var(--nr-success)' : 'var(--nr-accent)',
            }}
          />
        </div>

        <p className="text-sm text-muted m-0">
          {goal.met
            ? 'Goal reached today. Anything more is a bonus.'
            : goal.minutesToday === 0
              ? 'Nothing read yet today. A few minutes counts.'
              : `${goal.minutesRemaining} ${goal.minutesRemaining === 1 ? 'minute' : 'minutes'} to go.`}
        </p>
      </section>

      <section aria-labelledby="badges-heading" className="card flex-[1_1_320px] min-w-0">
        <div className="flex justify-between items-baseline gap-3 mb-3">
          <h2 id="badges-heading" className="text-lg font-semibold m-0">
            Badges
          </h2>
          <span className="text-sm text-muted">
            {earned} of {badges.length}
          </span>
        </div>

        <ul className="list-none p-0 m-0 flex flex-wrap gap-2 mb-4">
          {badges.map((badge) => (
            <li
              key={badge.id}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm"
              style={
                badge.earned
                  ? { borderColor: 'var(--nr-success)', background: '#eaf6ef', color: '#14181c' }
                  : { borderColor: 'var(--nr-border)', color: 'var(--nr-text-muted)' }
              }
              title={badge.description}
            >
              {/* Not colour alone: earned badges carry a tick as well. */}
              <span aria-hidden="true">{badge.earned ? '✓' : '·'}</span>
              <span>{badge.name}</span>
              <span className="nr-visually-hidden">
                {badge.earned ? 'earned' : 'not earned yet'} &mdash; {badge.description}
              </span>
            </li>
          ))}
        </ul>

        {nextUp.length > 0 && (
          <div className="text-sm text-muted">
            <p className="m-0 mb-1.5">Coming up:</p>
            {nextUp.map((badge) => (
              <p key={badge.id} className="m-0">
                {badge.name} &mdash; {badge.progress!.current} of {badge.progress!.target}
              </p>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
