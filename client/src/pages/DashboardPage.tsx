import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { API, type DocumentSummary } from '@neuroread/shared';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.js';

interface DocumentList {
  documents: DocumentSummary[];
  nextCursor: string | null;
}

function greeting(now = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function sourceLabel(sourceType: DocumentSummary['sourceType']): string {
  switch (sourceType) {
    case 'PASTE':
      return 'Pasted';
    case 'PDF':
      return 'PDF';
    case 'DOCX':
      return 'Word file';
    case 'TXT':
      return 'Text file';
    case 'IMAGE':
      return 'From a photo';
  }
}

export function DashboardPage() {
  const { user } = useAuth();

  const { data, isPending, isError } = useQuery({
    queryKey: ['documents', { limit: 5 }],
    queryFn: () => api<DocumentList>(API.documents.list, { query: { limit: 5 } }),
  });

  const documents = data?.documents ?? [];
  const continueReading = documents.find(
    (doc) => doc.percentComplete > 0 && doc.percentComplete < 100,
  );

  return (
    <>
      <h1 className="text-3xl font-bold mb-1">
        {greeting()}
        {user ? `, ${user.name.split(' ')[0]}` : ''}
      </h1>
      <p className="text-muted mb-7">
        {documents.length === 0
          ? 'Let us get you something to read.'
          : 'Here is where you left off.'}
      </p>

      {isError && (
        <p role="alert" className="alert alert-error mb-6">
          We could not load your reading just now. Try reloading the page.
        </p>
      )}

      {isPending && (
        <p role="status" className="text-muted">
          Loading your reading&hellip;
        </p>
      )}

      {!isPending && !isError && documents.length === 0 && (
        <div className="empty-state max-w-[560px]">
          <p className="text-xl font-semibold mb-2">Nothing here yet</p>
          <p className="text-muted mb-6 leading-relaxed">
            Paste some text and read it the way that suits you. You can change the font, size,
            spacing and colours at any time.
          </p>
          <Link to="/import" className="btn">
            Add your first reading
          </Link>
        </div>
      )}

      {!isPending && !isError && documents.length > 0 && (
        <>
          {continueReading && (
            <section
              aria-labelledby="continue-heading"
              className="card mb-6 flex flex-wrap gap-6 items-center"
            >
              <div className="flex-[999_1_340px] min-w-0">
                <p className="text-xs uppercase tracking-wider text-muted mb-1.5">
                  Continue reading
                </p>
                <h2 id="continue-heading" className="text-xl font-semibold mb-3">
                  {continueReading.title}
                </h2>
                <div
                  className="h-2.5 bg-bg rounded-full overflow-hidden max-w-[460px]"
                  role="progressbar"
                  aria-valuenow={Math.round(continueReading.percentComplete)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${Math.round(continueReading.percentComplete)} percent read`}
                >
                  <div
                    className="h-full bg-accent"
                    style={{ width: `${continueReading.percentComplete}%` }}
                  />
                </div>
                <p className="mt-2 text-sm text-muted">
                  {Math.round(continueReading.percentComplete)}% through
                </p>
              </div>
              <Link to={`/reader/${continueReading.id}`} className="btn">
                Carry on reading
              </Link>
            </section>
          )}

          <section aria-labelledby="recent-heading" className="card">
            <div className="flex justify-between items-baseline gap-4 mb-4">
              <h2 id="recent-heading" className="text-lg font-semibold">
                Recent reading
              </h2>
              <Link to="/import" className="text-sm">
                Add something new
              </Link>
            </div>

            <ul className="list-none p-0 m-0 flex flex-col">
              {documents.map((doc) => (
                <li
                  key={doc.id}
                  className="flex flex-wrap gap-4 items-center py-3 border-b border-border last:border-b-0"
                >
                  <span className="flex-[999_1_240px] min-w-0">
                    <Link
                      to={`/reader/${doc.id}`}
                      className="text-base font-semibold text-ink no-underline hover:underline"
                    >
                      {doc.title}
                    </Link>
                    <span className="block text-sm text-muted mt-0.5">
                      {sourceLabel(doc.sourceType)} &middot; {doc.wordCount.toLocaleString()} words
                      {doc.fleschKincaidGrade !== null && (
                        <>
                          {' '}
                          &middot; reading grade {Math.max(1, Math.round(doc.fleschKincaidGrade))}
                        </>
                      )}
                    </span>
                  </span>
                  <span className="text-sm text-muted whitespace-nowrap">
                    {doc.percentComplete >= 100
                      ? 'Finished'
                      : doc.percentComplete > 0
                        ? `${Math.round(doc.percentComplete)}%`
                        : 'Not started'}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
