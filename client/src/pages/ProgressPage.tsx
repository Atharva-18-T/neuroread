import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { API, type AnalyticsSummary, type AnalyticsTimeline } from '@neuroread/shared';
import { api } from '../lib/api.js';
import { ReadingBarChart } from '../components/ReadingBarChart.js';

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="card">
      <p className="text-sm text-muted mb-1.5">{label}</p>
      <p className="text-2xl font-bold m-0">{value}</p>
      {note && <p className="text-sm text-muted mt-1 mb-0">{note}</p>}
    </div>
  );
}

function duration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.round((totalSeconds % 3600) / 60);
  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${minutes}m`;
}

export function ProgressPage() {
  const summary = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: () => api<AnalyticsSummary>(API.analytics.summary),
  });

  const timeline = useQuery({
    queryKey: ['analytics', 'timeline'],
    queryFn: () => api<AnalyticsTimeline>(API.analytics.timeline, { query: { days: 30 } }),
  });

  if (summary.isPending) {
    return (
      <p role="status" className="text-muted">
        Loading&hellip;
      </p>
    );
  }

  if (summary.isError) {
    return (
      <p role="alert" className="alert alert-error">
        We could not load your progress just now. Try reloading the page.
      </p>
    );
  }

  const data = summary.data;

  // Section 12 of the brief: analytics must come from real saved activity, so
  // a new account sees this rather than a row of confident zeroes.
  if (!data.hasAnyActivity) {
    return (
      <>
        <h1 className="text-3xl font-bold mb-1">Your progress</h1>
        <p className="text-muted mb-7">
          Only you can see this. Nothing here is shared with anyone.
        </p>

        <div className="empty-state max-w-[560px]">
          <p className="text-xl font-semibold mb-2">Nothing to show yet</p>
          <p className="text-muted mb-6 leading-relaxed">
            Read something and your numbers will appear here. We will not invent any.
          </p>
          <Link to="/import" className="btn">
            Add reading
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="text-3xl font-bold mb-1">Your progress</h1>
      <p className="text-muted mb-7">Only you can see this. Nothing here is shared with anyone.</p>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <Stat label="Time reading" value={duration(data.totalReadingSeconds)} />
        <Stat
          label="Documents"
          value={String(data.documentsOpened)}
          note={`${data.sessionsCompleted} finished`}
        />
        <Stat
          label="Reading pace"
          value={data.averageWpm === null ? '—' : `${data.averageWpm} wpm`}
          note={data.averageWpm === null ? 'Read a little more to measure this' : undefined}
        />
        <Stat
          label="Practice right first time"
          value={data.practiceAccuracyPercent === null ? '—' : `${data.practiceAccuracyPercent}%`}
          note={`${data.practiceAttempts} attempts`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3 mb-6">
        <div className="lg:col-span-2">
          {timeline.data ? (
            <ReadingBarChart points={timeline.data.points} />
          ) : (
            <div className="card">
              <p role="status" className="text-muted m-0">
                Loading the chart&hellip;
              </p>
            </div>
          )}
        </div>

        <section aria-labelledby="simpler-heading" className="card">
          <h2 id="simpler-heading" className="text-lg font-semibold mb-4">
            When you ask for simpler words
          </h2>

          {data.averageGradeReduction === null ? (
            <p className="text-sm leading-relaxed text-muted m-0">
              You have not simplified anything yet. Open a document, select a hard paragraph and
              choose <strong>Simplify</strong> — the reading level before and after will show up
              here.
            </p>
          ) : (
            <>
              <p className="text-sm text-muted mb-1.5">Average drop in reading level</p>
              <p className="text-4xl font-bold text-accent leading-none m-0 mb-4">
                {data.averageGradeReduction > 0 ? '−' : ''}
                {Math.abs(data.averageGradeReduction).toFixed(1)}
              </p>
              <p className="text-sm leading-relaxed text-muted m-0">
                School years, averaged across everything you have simplified. Measured with the
                Flesch&ndash;Kincaid formula on the real text, before and after.
              </p>
            </>
          )}
        </section>
      </div>

      <div className="card max-w-[760px]">
        <h2 className="text-base font-semibold mb-3">What these numbers are not</h2>
        <p className="text-sm leading-relaxed text-muted m-0">
          They describe what you did in this app, nothing more. They are not a reading assessment,
          they are not compared with anyone else, and they say nothing about whether you have a
          reading difficulty.
        </p>
      </div>
    </>
  );
}
