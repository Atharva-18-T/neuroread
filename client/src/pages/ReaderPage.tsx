import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { API, readingEaseLabel, type DocumentDetail } from '@neuroread/shared';
import { ApiRequestError, api } from '../lib/api.js';
import { usePreferences } from '../lib/preferences.js';

/**
 * M2 is the reader shell: it renders the saved text on the reading surface with
 * the signed-in reader's own presentation settings. Speech, word highlighting
 * and the focus ruler land in M3; the AI panel in M5.
 */

function toParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((block) => block.replace(/\s*\n\s*/g, ' ').trim())
    .filter((block) => block.length > 0);
}

export function ReaderPage() {
  const { documentId } = useParams<{ documentId: string }>();
  const prefs = usePreferences((state) => state.prefs);

  const { data, isPending, error } = useQuery({
    queryKey: ['document', documentId],
    queryFn: () => api<DocumentDetail>(API.documents.byId(documentId as string)),
    enabled: Boolean(documentId),
    retry: false,
  });

  if (isPending) {
    return (
      <p role="status" className="text-muted">
        Opening&hellip;
      </p>
    );
  }

  if (error) {
    const notFound = error instanceof ApiRequestError && error.code === 'NOT_FOUND';
    return (
      <div className="empty-state max-w-[560px] text-left">
        <h1 className="text-xl font-semibold mb-2">
          {notFound ? 'We cannot find that document' : 'We could not open that'}
        </h1>
        <p className="text-muted mb-5 leading-relaxed">
          {notFound
            ? 'It may have been deleted, or the link may be old.'
            : 'Something went wrong on our side. Try again in a moment.'}
        </p>
        <Link to="/dashboard" className="btn btn-secondary">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const paragraphs = toParagraphs(data.extractedText);
  const grade = data.fleschKincaidGrade;

  return (
    <>
      <div className="flex flex-wrap gap-4 items-start justify-between mb-5">
        <div className="min-w-0">
          <Link to="/dashboard" className="text-sm no-underline hover:underline">
            &larr; Dashboard
          </Link>
          <h1 className="text-2xl font-bold mt-1.5 mb-1">{data.title}</h1>
          <p className="text-sm text-muted">
            {data.wordCount.toLocaleString()} words
            {grade !== null && (
              <>
                {' '}
                &middot; reading grade {Math.max(1, Math.round(grade))}
                {data.fleschReadingEase !== null && (
                  <> &middot; {readingEaseLabel(data.fleschReadingEase).toLowerCase()}</>
                )}
              </>
            )}
          </p>
        </div>

        <Link to="/settings/reading" className="btn btn-secondary">
          Aa Change how this looks
        </Link>
      </div>

      <div className="alert alert-note mb-5 max-w-[760px]">
        Reading aloud, word highlighting and the focus ruler arrive in M3. This screen is the
        reading surface itself, using your saved settings.
      </div>

      {/* The surface reads every presentation value from CSS variables, which
          the preferences store writes on the root element. */}
      <article
        className="nr-reader-surface rounded-md py-9"
        data-reader-theme={prefs.theme}
        aria-label={`${data.title}, reading view`}
      >
        {paragraphs.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </article>
    </>
  );
}
