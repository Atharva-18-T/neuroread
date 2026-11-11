import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { gradeLabel, API, type DocumentSummary } from '@neuroread/shared';
import { api } from '../lib/api.js';

interface DocumentList {
  documents: DocumentSummary[];
  nextCursor: string | null;
}

function sourceLabel(sourceType: DocumentSummary['sourceType']): string {
  return {
    PASTE: 'Pasted',
    PDF: 'PDF',
    DOCX: 'Word file',
    TXT: 'Text file',
    IMAGE: 'From a photo',
  }[sourceType];
}

function gradeTone(grade: number | null): string {
  if (grade === null) return 'text-muted';
  if (grade <= 7) return 'text-[color:var(--nr-success)]';
  if (grade <= 11) return 'text-[color:var(--nr-warning)]';
  return 'text-[color:var(--nr-danger)]';
}

export function LibraryPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'recent' | 'title' | 'grade'>('recent');
  const [confirming, setConfirming] = useState<string | null>(null);

  const { data, isPending, isError } = useQuery({
    queryKey: ['documents', { search, sort }],
    queryFn: () => api<DocumentList>(API.documents.list, { query: { search, sort, limit: 50 } }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api<void>(API.documents.byId(id), { method: 'DELETE' }),
    onSuccess: () => {
      setConfirming(null);
      void queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
  });

  const documents = data?.documents ?? [];

  return (
    <>
      <div className="flex flex-wrap gap-4 items-end justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold mb-1">My library</h1>
          <p className="text-muted">
            {isPending
              ? 'Loading…'
              : `${documents.length} document${documents.length === 1 ? '' : 's'}`}
          </p>
        </div>
        <Link to="/import" className="btn">
          Add reading
        </Link>
      </div>

      <div className="card mb-5 flex flex-wrap gap-4 items-end">
        <div className="flex-[999_1_280px] min-w-0">
          <label htmlFor="search" className="field-label">
            Search your documents
          </label>
          <input
            id="search"
            type="search"
            className="input"
            placeholder="Title or words inside"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="flex-[1_1_160px]">
          <label htmlFor="sort" className="field-label">
            Sort by
          </label>
          <select
            id="sort"
            className="input"
            value={sort}
            onChange={(event) => setSort(event.target.value as typeof sort)}
          >
            <option value="recent">Recently opened</option>
            <option value="title">Title</option>
            <option value="grade">Reading grade</option>
          </select>
        </div>
      </div>

      {isError && (
        <p role="alert" className="alert alert-error">
          We could not load your library. Try reloading the page.
        </p>
      )}

      {!isPending && documents.length === 0 && (
        <div className="empty-state max-w-[560px]">
          <p className="text-xl font-semibold mb-2">
            {search ? 'Nothing matched that' : 'Nothing here yet'}
          </p>
          <p className="text-muted mb-6 leading-relaxed">
            {search
              ? 'Try a different word, or clear the search.'
              : 'Add a PDF, a Word file, a photo of a page, or just paste some text.'}
          </p>
          {!search && (
            <Link to="/import" className="btn">
              Add your first document
            </Link>
          )}
        </div>
      )}

      <ul className="list-none p-0 m-0 flex flex-col gap-3">
        {documents.map((doc) => (
          <li key={doc.id} className="card flex flex-wrap gap-4 items-center">
            <span className="flex-[999_1_260px] min-w-0">
              <Link
                to={`/reader/${doc.id}`}
                className="text-lg font-semibold text-ink no-underline hover:underline"
              >
                {doc.title}
              </Link>
              <span className="block text-sm text-muted mt-1">
                {sourceLabel(doc.sourceType)} &middot; {doc.wordCount.toLocaleString()} words
                {doc.percentComplete > 0 && ` · ${Math.round(doc.percentComplete)}% read`}
              </span>
            </span>

            <span
              className={`text-sm font-semibold whitespace-nowrap ${gradeTone(doc.fleschKincaidGrade)}`}
            >
              {doc.fleschKincaidGrade === null
                ? '—'
                : `Grade ${gradeLabel(doc.fleschKincaidGrade)}`}
            </span>

            <span className="flex gap-2">
              <Link to={`/reader/${doc.id}`} className="btn btn-secondary">
                Read
              </Link>
              {confirming === doc.id ? (
                <>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => remove.mutate(doc.id)}
                    disabled={remove.isPending}
                  >
                    Delete for good
                  </button>
                  <button
                    type="button"
                    className="btn btn-quiet"
                    onClick={() => setConfirming(null)}
                  >
                    Keep it
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => setConfirming(doc.id)}
                  aria-label={`Delete ${doc.title}`}
                >
                  Delete
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
