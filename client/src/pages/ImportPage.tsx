import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  API,
  MAX_DOCUMENT_CHARS,
  readingEaseLabel,
  scoreReadability,
  type DocumentDetail,
} from '@neuroread/shared';
import { ApiRequestError, api } from '../lib/api.js';

/**
 * M2 covers pasted text only. File upload and OCR arrive in M4, where the
 * extraction happens in the browser and posts to this same endpoint.
 */
export function ImportPage() {
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const trimmed = text.trim();

  // Shown before saving, so the reading level is visible as soon as the text is.
  const readability = useMemo(
    () => (trimmed.length > 40 ? scoreReadability(trimmed) : null),
    [trimmed],
  );

  const tooLong = text.length > MAX_DOCUMENT_CHARS;
  const canSubmit = trimmed.length > 0 && title.trim().length > 0 && !tooLong && !busy;

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;

    setBusy(true);
    setError(null);

    try {
      const doc = await api<DocumentDetail>(API.documents.create, {
        method: 'POST',
        body: { title: title.trim(), text: trimmed, sourceType: 'PASTE', language: 'en' },
      });
      navigate(`/reader/${doc.id}`);
    } catch (cause) {
      setError(
        cause instanceof ApiRequestError
          ? cause.message
          : 'We could not save that. Please try again.',
      );
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className="text-3xl font-bold mb-1">Add something to read</h1>
      <p className="text-muted mb-7 max-w-[680px]">
        Paste any text and read it the way that suits you.
      </p>

      <div className="flex flex-wrap gap-6 items-start">
        <form onSubmit={onSubmit} className="card flex-[999_1_460px] min-w-0" noValidate>
          <div className="mb-4">
            <label htmlFor="title" className="field-label">
              Give it a name
            </label>
            <input
              id="title"
              type="text"
              className="input"
              placeholder="Biology homework"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="text" className="field-label">
              Text
            </label>
            <textarea
              id="text"
              className="input"
              rows={12}
              placeholder="Paste here"
              required
              aria-describedby="text-count"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <p
              id="text-count"
              className={`field-hint ${tooLong ? 'text-[color:var(--nr-danger)]' : ''}`}
            >
              {text.length.toLocaleString()} of {MAX_DOCUMENT_CHARS.toLocaleString()} characters
              {tooLong && ' — that is too long. Try splitting it into two documents.'}
            </p>
          </div>

          {error && (
            <p role="alert" className="alert alert-error mt-4">
              {error}
            </p>
          )}

          <button type="submit" className="btn mt-5" disabled={!canSubmit}>
            {busy ? 'Saving…' : 'Save and start reading'}
          </button>
        </form>

        <div className="flex-[1_1_280px] min-w-0 flex flex-col gap-4">
          {readability ? (
            <div className="card">
              <h2 className="text-base font-semibold mb-3">How hard this reads</h2>
              <p className="text-3xl font-bold text-accent leading-none mb-1.5">
                Grade {Math.max(1, Math.round(readability.fleschKincaidGrade))}
              </p>
              <p className="text-sm text-muted mb-4">
                {readingEaseLabel(readability.fleschReadingEase)} &middot; reading ease{' '}
                {Math.round(readability.fleschReadingEase)}
              </p>
              <p className="text-sm leading-relaxed text-muted">
                Measured from the text itself, before it is saved. Once it is open you can ask for a
                simpler version and compare the two.
              </p>
            </div>
          ) : (
            <div className="card">
              <h2 className="text-base font-semibold mb-2">How hard this reads</h2>
              <p className="text-sm leading-relaxed text-muted">
                Paste a sentence or two and the reading level appears here.
              </p>
            </div>
          )}

          <div className="alert alert-note">
            PDF, Word and photo import arrive in M4. They will read the file in your browser and
            save only the text, so the file itself is never uploaded.
          </div>
        </div>
      </div>
    </>
  );
}
