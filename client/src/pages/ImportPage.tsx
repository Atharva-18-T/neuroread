import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  gradeLabel,
  API,
  MAX_DOCUMENT_CHARS,
  readingEaseLabel,
  scoreReadability,
  type DocumentDetail,
  type SourceType,
  type WordCorrection,
} from '@neuroread/shared';
import { ApiRequestError, api } from '../lib/api.js';
import { ExtractionError, extractText, type ExtractionProgress } from '../lib/extract.js';

/**
 * Bringing text in.
 *
 * Paste, or a PDF, Word file or photograph. Files are opened and read in the
 * browser — nothing is uploaded — and whatever comes out is shown for checking
 * before a single row is written. For a photograph that review is the whole
 * point: recognition is never perfect, and a visible uncertain word is far
 * better than a silent wrong one.
 */
export function ImportPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [sourceType, setSourceType] = useState<SourceType>('PASTE');
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [corrections, setCorrections] = useState<WordCorrection[]>([]);
  const [needsReview, setNeedsReview] = useState(false);
  const [progress, setProgress] = useState<ExtractionProgress | null>(null);
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  const trimmed = text.trim();
  const readability = useMemo(
    () => (trimmed.length > 40 ? scoreReadability(trimmed) : null),
    [trimmed],
  );

  const tooLong = text.length > MAX_DOCUMENT_CHARS;
  const canSubmit = trimmed.length > 0 && title.trim().length > 0 && !tooLong && !busy;

  const uncertain = corrections.filter((c) => c.confidence === 'uncertain');
  const fixed = corrections.filter((c) => c.confidence === 'corrected');

  async function handleFile(file: File) {
    setError(null);
    setProgress({ stage: 'reading', percent: null, message: 'Opening the file' });

    try {
      const result = await extractText(file, setProgress);

      setText(result.text);
      setSourceType(result.sourceType);
      setPageCount(result.pageCount);
      setCorrections(result.corrections);
      setNeedsReview(result.needsReview);
      if (title.trim() === '') setTitle(file.name.replace(/\.[^.]+$/, ''));
    } catch (cause) {
      if (cause instanceof ExtractionError) setError({ message: cause.message, hint: cause.hint });
      else setError({ message: 'We could not read that file.', hint: 'Try a different one.' });
    } finally {
      setProgress(null);
    }
  }

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;

    setBusy(true);
    setError(null);

    try {
      const doc = await api<DocumentDetail>(API.documents.create, {
        method: 'POST',
        body: {
          title: title.trim(),
          text: trimmed,
          sourceType,
          pageCount,
          language: 'en',
        },
      });
      navigate(`/reader/${doc.id}`);
    } catch (cause) {
      setError({
        message:
          cause instanceof ApiRequestError ? cause.message : 'We could not save that. Try again.',
      });
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className="text-3xl font-bold mb-1">Add something to read</h1>
      <p className="text-muted mb-7 max-w-[680px]">
        Paste text, or add a PDF, a Word file or a photograph of a page. Whichever you choose, you
        see the text and can fix it before anything is saved.
      </p>

      <div className="flex flex-wrap gap-6 items-start">
        <form onSubmit={onSubmit} className="flex-[999_1_480px] min-w-0" noValidate>
          {/* File drop */}
          <div
            className={`card mb-5 border-2 border-dashed text-center ${dragging ? 'border-accent' : ''}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              const file = event.dataTransfer.files[0];
              if (file) void handleFile(file);
            }}
          >
            {progress ? (
              <>
                <p className="font-semibold mb-2">{progress.message}</p>
                <div className="h-2 bg-bg rounded-full overflow-hidden max-w-[320px] mx-auto">
                  <div
                    className="h-full bg-accent transition-all"
                    style={{ width: `${(progress.percent ?? 0.4) * 100}%` }}
                  />
                </div>
                <p className="text-sm text-muted mt-3 mb-0">
                  This happens in your browser. The file is never uploaded.
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold mb-2">Drop a file here</p>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Choose a file
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="nr-visually-hidden"
                  accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void handleFile(file);
                  }}
                />
                <p className="text-sm text-muted mt-3 mb-0">
                  PDF, Word, plain text, or a photo &middot; up to 10 MB
                </p>
              </>
            )}
          </div>

          {error && (
            <div role="alert" className="alert alert-error mb-5">
              <strong className="block">{error.message}</strong>
              {error.hint && <span>{error.hint}</span>}
            </div>
          )}

          {needsReview && (
            <div className="alert alert-note mb-5">
              <strong className="block mb-1">Please check this text.</strong>
              It was read off a picture, which is never perfect.
              {fixed.length > 0 &&
                ` We corrected ${fixed.length} likely mistake${fixed.length === 1 ? '' : 's'}.`}
              {uncertain.length > 0 && (
                <>
                  {' '}
                  {uncertain.length} word{uncertain.length === 1 ? '' : 's'} we are unsure about:{' '}
                  <strong>
                    {uncertain
                      .slice(0, 8)
                      .map((c) => c.original)
                      .join(', ')}
                  </strong>
                  .
                </>
              )}
            </div>
          )}

          <div className="card">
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
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>

            <div>
              <label htmlFor="text" className="field-label">
                {sourceType === 'PASTE'
                  ? 'Text'
                  : 'The text we read — edit anything that looks wrong'}
              </label>
              <textarea
                id="text"
                className="input"
                rows={14}
                placeholder="Paste here, or add a file above"
                required
                aria-describedby="text-count"
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
              <p
                id="text-count"
                className="field-hint"
                style={tooLong ? { color: 'var(--nr-danger)' } : undefined}
              >
                {text.length.toLocaleString()} of {MAX_DOCUMENT_CHARS.toLocaleString()} characters
                {tooLong && ' — too long. Try splitting it into two documents.'}
              </p>
            </div>

            <button type="submit" className="btn mt-5" disabled={!canSubmit}>
              {busy ? 'Saving…' : 'Save and start reading'}
            </button>
          </div>
        </form>

        <div className="flex-[1_1_260px] min-w-0 flex flex-col gap-4">
          <div className="card">
            <h2 className="text-base font-semibold mb-3">How hard this reads</h2>
            {readability ? (
              <>
                <p className="text-3xl font-bold text-accent leading-none mb-1.5">
                  Grade {gradeLabel(readability.fleschKincaidGrade)}
                </p>
                <p className="text-sm text-muted mb-4">
                  {readingEaseLabel(readability.fleschReadingEase)} &middot; reading ease{' '}
                  {Math.round(readability.fleschReadingEase)}
                </p>
                <p className="text-sm leading-relaxed text-muted">
                  Measured from the text itself, before it is saved. Once it is open you can ask for
                  a simpler version and compare the two.
                </p>
              </>
            ) : (
              <p className="text-sm leading-relaxed text-muted">
                Add a sentence or two and the reading level appears here.
              </p>
            )}
          </div>

          <div className="card">
            <h2 className="text-base font-semibold mb-2">What happens to your file</h2>
            <p className="text-sm leading-relaxed text-muted">
              It is opened and read inside this browser. Only the text is saved to your account
              &mdash; the original PDF or photograph is never uploaded and never stored.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
