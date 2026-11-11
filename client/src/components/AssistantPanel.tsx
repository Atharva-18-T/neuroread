import { useState } from 'react';
import {
  gradeLabel,
  API,
  type AskResponse,
  type ExplainResponse,
  type SimplifyResponse,
  type SummarizeResponse,
} from '@neuroread/shared';
import { ApiRequestError, api } from '../lib/api.js';

/**
 * The reading assistant.
 *
 * Everything it shows is labelled as generated and sits beside the original
 * rather than replacing it, which is what section 4.10 of the brief requires:
 * the reader must always be able to check the rewrite against what was
 * actually written.
 */

type Result =
  | { kind: 'simplify'; data: SimplifyResponse }
  | { kind: 'summarize'; data: SummarizeResponse }
  | { kind: 'explain'; data: ExplainResponse }
  | { kind: 'ask'; data: AskResponse };

export interface AssistantPanelProps {
  documentId: string | null;
  passage: string;
  isSelection: boolean;
  /** Offsets of the selection in the document, when there is one. */
  selectionRange: { start: number; end: number } | null;
  onHighlighted: () => void;
  onClose: () => void;
}

export function AssistantPanel({
  documentId,
  passage,
  isSelection,
  selectionRange,
  onHighlighted,
  onClose,
}: AssistantPanelProps) {
  const [highlighting, setHighlighting] = useState(false);
  const [highlighted, setHighlighted] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState('');

  async function run<T>(kind: string, path: string, body: unknown, wrap: (data: T) => Result) {
    setBusy(kind);
    setError(null);

    try {
      setResult(wrap(await api<T>(path, { method: 'POST', body })));
    } catch (cause) {
      setError(
        cause instanceof ApiRequestError
          ? cause.message
          : 'That did not work. You can carry on reading without it.',
      );
    } finally {
      setBusy(null);
    }
  }

  const base = { documentId, text: passage };

  return (
    <aside
      aria-label="Reading assistant"
      className="flex-[1_1_320px] min-w-0 max-w-[420px] card flex flex-col gap-3.5"
    >
      <div className="flex justify-between items-center gap-3">
        <h2 className="text-base font-semibold m-0">Ask about this passage</h2>
        <button
          type="button"
          className="btn btn-quiet px-3"
          aria-label="Close the assistant"
          onClick={onClose}
        >
          &times;
        </button>
      </div>

      <div className="bg-bg border border-border rounded-md p-3">
        <p className="text-xs uppercase tracking-wider text-muted m-0 mb-1">
          {isSelection ? 'You selected' : 'Using the start of this document'}
        </p>
        <p className="text-sm m-0 line-clamp-4">
          {passage.length > 240 ? `${passage.slice(0, 240)}…` : passage}
        </p>
        {!isSelection && (
          <p className="text-xs text-muted m-0 mt-2">
            Select some text in the reader to ask about just that part.
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {isSelection && selectionRange && documentId && (
          <button
            type="button"
            className="btn btn-quiet"
            disabled={highlighting || highlighted}
            onClick={() => {
              setHighlighting(true);
              setError(null);

              void api(API.annotations.create, {
                method: 'POST',
                body: {
                  documentId,
                  startOffset: selectionRange.start,
                  endOffset: selectionRange.end,
                  quotedText: passage.slice(0, 2000),
                  color: '#ffd166',
                },
              })
                .then(() => {
                  setHighlighted(true);
                  onHighlighted();
                })
                .catch((cause: unknown) => {
                  setError(
                    cause instanceof ApiRequestError
                      ? cause.message
                      : 'We could not save that highlight.',
                  );
                })
                .finally(() => setHighlighting(false));
            }}
          >
            {highlighted ? 'Highlighted' : highlighting ? 'Saving…' : 'Highlight'}
          </button>
        )}

        <button
          type="button"
          className="btn"
          disabled={busy !== null}
          onClick={() =>
            void run<SimplifyResponse>(
              'simplify',
              API.ai.simplify,
              { ...base, targetGrade: 6 },
              (data) => ({
                kind: 'simplify',
                data,
              }),
            )
          }
        >
          {busy === 'simplify' ? 'Working…' : 'Simplify'}
        </button>

        <button
          type="button"
          className="btn btn-quiet"
          disabled={busy !== null}
          onClick={() =>
            void run<SummarizeResponse>(
              'summarize',
              API.ai.summarize,
              { ...base, maxSentences: 3 },
              (data) => ({
                kind: 'summarize',
                data,
              }),
            )
          }
        >
          Summarise
        </button>

        {isSelection && passage.split(/\s+/).length <= 3 && (
          <button
            type="button"
            className="btn btn-quiet"
            disabled={busy !== null}
            onClick={() =>
              void run<ExplainResponse>(
                'explain',
                API.ai.explain,
                { ...base, target: passage },
                (data) => ({ kind: 'explain', data }),
              )
            }
          >
            What does it mean?
          </button>
        )}
      </div>

      <form
        className="flex gap-2 items-end"
        onSubmit={(event) => {
          event.preventDefault();
          if (question.trim().length === 0) return;
          void run<AskResponse>('ask', API.ai.ask, { ...base, question }, (data) => ({
            kind: 'ask',
            data,
          }));
        }}
      >
        <div className="flex-1">
          <label htmlFor="question" className="field-label">
            Your question
          </label>
          <input
            id="question"
            type="text"
            className="input"
            placeholder="What does vapour mean?"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-quiet" disabled={busy !== null}>
          Ask
        </button>
      </form>

      {error && (
        <p role="alert" className="alert alert-error m-0">
          {error}
        </p>
      )}

      {result && (
        <div className="border border-border rounded-md overflow-hidden">
          <p className="alert alert-note rounded-none border-0 border-b m-0 text-xs">
            Written by {result.data.provider === 'mock' ? 'NeuroRead' : result.data.provider}
            {result.data.cached && ' · saved earlier'} &middot; may contain mistakes
            {result.kind === 'simplify' && (
              <>
                {' '}
                &middot; grade{' '}
                {Math.max(
                  1,
                  Math.round(result.data.originalReadability.fleschKincaidGrade),
                )} &rarr; {gradeLabel(result.data.simplifiedReadability.fleschKincaidGrade)}
              </>
            )}
          </p>

          <div className="p-3 text-base leading-relaxed">
            {result.kind === 'simplify' && <p className="m-0">{result.data.simplifiedText}</p>}
            {result.kind === 'summarize' && <p className="m-0">{result.data.summary}</p>}
            {result.kind === 'explain' && <p className="m-0">{result.data.explanation}</p>}
            {result.kind === 'ask' && (
              <>
                <p className="m-0">{result.data.answer}</p>
                {!result.data.groundedInPassage && (
                  <p className="text-sm text-muted mt-2 mb-0">
                    This answer is not in the passage, so nothing was made up to fill the gap.
                  </p>
                )}
              </>
            )}
          </div>

          {result.kind === 'simplify' && (
            <details className="border-t border-border">
              <summary className="cursor-pointer px-3 py-2 text-sm">
                Compare with the original
              </summary>
              <p className="px-3 pb-3 m-0 text-sm leading-relaxed text-muted">{passage}</p>
            </details>
          )}
        </div>
      )}
    </aside>
  );
}
