import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { API, type DueSummary } from '@neuroread/shared';
import { api } from '../lib/api.js';
import { PracticeSession } from '../components/PracticeSession.js';
import { RewardsPanel } from '../components/RewardsPanel.js';

/**
 * Practice.
 *
 * Deliberately gentle: one exercise at a time, no score shown mid-session, no
 * sounds, no ranking. The copy at the bottom is required rather than
 * decorative — section 11 of the brief forbids inferring anything about a
 * reader from their activity, and a practice module is exactly where that
 * temptation lives.
 */
export function PracticePage() {
  const [running, setRunning] = useState(false);

  const { data, isPending, refetch } = useQuery({
    queryKey: ['practice', 'due'],
    queryFn: () => api<DueSummary>(API.practice.due),
  });

  if (running) {
    return (
      <PracticeSession
        onFinish={() => {
          setRunning(false);
          void refetch();
        }}
      />
    );
  }

  const due = data?.dueNow ?? 0;
  const tracked = data?.totalTracked ?? 0;

  return (
    <>
      <h1 className="text-3xl font-bold mb-1">Practice</h1>
      <p className="text-muted mb-7 max-w-[700px]">
        Short exercises built from your own reading. Words you find hard come back more often; words
        you know come back rarely.
      </p>

      <RewardsPanel />

      {isPending && (
        <p role="status" className="text-muted">
          Loading&hellip;
        </p>
      )}

      {!isPending && tracked === 0 && (
        <div className="empty-state max-w-[560px]">
          <p className="text-xl font-semibold mb-2">Nothing to practise yet</p>
          <p className="text-muted mb-6 leading-relaxed">
            Read something first. Tap a word you are unsure of and ask what it means, and it will be
            added here for you to practise later.
          </p>
          <Link to="/library" className="btn">
            Go to my library
          </Link>
        </div>
      )}

      {!isPending && tracked > 0 && (
        <>
          <div className="flex flex-wrap gap-6 mb-7">
            <section className="card flex-[999_1_420px] min-w-0 flex flex-wrap gap-6 items-center">
              <div className="flex-[1_1_180px]">
                <h2 className="text-lg font-semibold mb-2.5">Due now</h2>
                <p className="text-5xl font-bold text-accent leading-none m-0">{due}</p>
                <p className="text-sm text-muted mt-1.5 mb-0">
                  {due === 1 ? 'word' : 'words'} &middot; about {Math.max(1, Math.round(due * 0.5))}{' '}
                  minutes
                </p>
              </div>
              <button
                type="button"
                className="btn"
                onClick={() => setRunning(true)}
                disabled={due === 0}
              >
                {due === 0 ? 'Nothing due right now' : "Start today's practice"}
              </button>
            </section>

            <div className="card flex-[1_1_220px] min-w-0">
              <h2 className="text-lg font-semibold mb-2.5">Streak</h2>
              <p
                className="text-5xl font-bold leading-none m-0"
                style={{ color: 'var(--nr-amber-500)' }}
              >
                {data?.streakDays ?? 0}
              </p>
              <p className="text-sm text-muted mt-1.5 mb-0">days in a row</p>
            </div>

            <div className="card flex-[1_1_220px] min-w-0">
              <h2 className="text-lg font-semibold mb-2.5">Words tracked</h2>
              <p className="text-5xl font-bold text-ink leading-none m-0">{tracked}</p>
              <p className="text-sm text-muted mt-1.5 mb-0">from your own reading</p>
            </div>
          </div>

          {due === 0 && (
            <div className="alert alert-note max-w-[640px] mb-7">
              Everything you are working on has been practised recently. Come back tomorrow, or read
              something new and look up a word you are unsure of.
            </div>
          )}
        </>
      )}

      <div className="card max-w-[760px]">
        <h2 className="text-base font-semibold mb-3">This is practice, not a test</h2>
        <p className="text-sm leading-relaxed text-muted m-0">
          Your scores are here to choose what to show you next, and nothing else. They are not a
          diagnosis, they are not compared with anyone, and they are never used to label you as a
          reader of any kind. Only you can see them.
        </p>
      </div>
    </>
  );
}
