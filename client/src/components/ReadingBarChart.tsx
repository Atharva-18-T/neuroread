import { useState } from 'react';
import type { AnalyticsTimelinePoint } from '@neuroread/shared';

/**
 * Minutes read per day.
 *
 * One series, so no legend — the heading names it. One hue for magnitude
 * rather than a different colour per bar, which would imply a category that
 * does not exist. Days with no reading are drawn as an empty slot rather than
 * dropped: a gap is information, and removing it would silently redraw the
 * shape of someone's week.
 *
 * Identity never rests on colour alone: every value is reachable as text,
 * through the tooltip and through the table underneath.
 */
export function ReadingBarChart({ points }: { points: AnalyticsTimelinePoint[] }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const minutes = points.map((point) => Math.round(point.readingSeconds / 60));
  const peak = Math.max(1, ...minutes);

  // Summed from seconds, not from the rounded per-day minutes. Rounding first
  // and adding afterwards drops every remainder, which made this total
  // disagree with the one on the tile above it.
  const totalSeconds = points.reduce((sum, point) => sum + point.readingSeconds, 0);
  const total = Math.round(totalSeconds / 60);
  const activeDays = points.filter((point) => point.readingSeconds > 0).length;

  const formatDay = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  return (
    <section aria-labelledby="chart-heading" className="card">
      <div className="flex flex-wrap gap-3 items-baseline justify-between mb-1">
        <h2 id="chart-heading" className="text-lg font-semibold m-0">
          Minutes read each day
        </h2>
        <button
          type="button"
          className="btn btn-quiet text-sm px-3"
          onClick={() => setShowTable((open) => !open)}
          aria-expanded={showTable}
        >
          {showTable ? 'Show the chart' : 'Show as a table'}
        </button>
      </div>

      <p className="text-sm text-muted mb-5">
        {total} minutes over {points.length} days, on {activeDays}{' '}
        {activeDays === 1 ? 'day' : 'days'}. Busiest day: {peak} minutes.
      </p>

      {showTable ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <caption className="nr-visually-hidden">Minutes read each day</caption>
            <thead>
              <tr className="text-left border-b-2 border-border">
                <th scope="col" className="py-2 pr-4">
                  Day
                </th>
                <th scope="col" className="py-2 pr-4">
                  Minutes
                </th>
                <th scope="col" className="py-2">
                  Words
                </th>
              </tr>
            </thead>
            <tbody>
              {points.map((point, index) => (
                <tr key={point.date} className="border-b border-border">
                  <td className="py-1.5 pr-4">{formatDay(point.date)}</td>
                  <td className="py-1.5 pr-4">{minutes[index]}</td>
                  <td className="py-1.5">{point.wordsRead.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          {/* The whole plot carries one text alternative; the table is the
              detailed equivalent. */}
          <div
            className="relative"
            role="img"
            aria-label={`Bar chart of minutes read each day. ${total} minutes in total across ${points.length} days, with a busiest day of ${peak} minutes.`}
          >
            <div
              className="absolute inset-x-0 top-0 border-t border-dashed border-border"
              aria-hidden="true"
            />
            <span className="absolute right-0 -top-5 text-xs text-muted" aria-hidden="true">
              {peak} min
            </span>

            <div className="flex items-end gap-0.5 h-44 border-b border-border">
              {points.map((point, index) => {
                const value = minutes[index] ?? 0;
                const height = (value / peak) * 100;

                return (
                  <div
                    key={point.date}
                    className="flex-1 h-full flex items-end relative"
                    onMouseEnter={() => setHovered(index)}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => setHovered(index)}
                    onBlur={() => setHovered(null)}
                    tabIndex={-1}
                  >
                    <div
                      className="w-full rounded-t"
                      style={{
                        height: value === 0 ? 2 : `max(3px, ${height}%)`,
                        background: value === 0 ? 'var(--nr-border)' : 'var(--nr-accent)',
                        opacity: hovered === null || hovered === index ? 1 : 0.55,
                        transition: 'opacity 120ms ease',
                      }}
                    />

                    {hovered === index && (
                      <div
                        role="status"
                        className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs shadow-md"
                      >
                        <strong>{formatDay(point.date)}</strong>
                        <br />
                        {value} min
                        {point.wordsRead > 0 && (
                          <> &middot; {point.wordsRead.toLocaleString()} words</>
                        )}
                        {point.wpm !== null && <> &middot; {point.wpm} wpm</>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-between mt-2 text-xs text-muted" aria-hidden="true">
            <span>{points[0] ? formatDay(points[0].date) : ''}</span>
            <span>today</span>
          </div>
        </>
      )}
    </section>
  );
}
