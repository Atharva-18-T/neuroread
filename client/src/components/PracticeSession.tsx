import { useEffect, useRef, useState } from 'react';
import { API, type SpellingResult } from '@neuroread/shared';
import { api } from '../lib/api.js';

interface Exercise {
  id: string;
  type: string;
  prompt: string;
  payload: { word?: string; options?: string[]; correctIndex?: number };
}

interface SessionResponse {
  session: { id: string };
  exercises: Exercise[];
}

interface AttemptResult {
  isCorrect: boolean;
  correctAnswer: string | null;
  returnsIn: string | null;
  /** Letter-by-letter marking, for a spelling attempt. */
  spelling: SpellingResult | null;
}

/**
 * The exercise player: one question on screen at a time.
 *
 * A grid of questions is exactly the crowded layout this product exists to
 * avoid, so the session shows a single exercise, gives immediate feedback, and
 * says when the word will come back — a reader who understands why something
 * returns is more likely to keep going.
 */
export function PracticeSession({ onFinish }: { onFinish: () => void }) {
  const [data, setData] = useState<SessionResponse | null>(null);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [correct, setCorrect] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [typed, setTyped] = useState('');
  const startedAt = useRef(Date.now());

  useEffect(() => {
    api<SessionResponse>(API.practice.sessions, {
      method: 'POST',
      body: { exerciseCount: 10 },
    })
      .then((response) => {
        setData(response);
        startedAt.current = Date.now();
      })
      .catch(() => setError('We could not start a practice session. Try again in a moment.'));
  }, []);

  if (error) {
    return (
      <div className="empty-state max-w-[560px] text-left">
        <p role="alert" className="text-lg font-semibold mb-3">
          {error}
        </p>
        <button type="button" className="btn btn-secondary" onClick={onFinish}>
          Back to practice
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <p role="status" className="text-muted">
        Getting your words ready&hellip;
      </p>
    );
  }

  const exercises = data.exercises;

  if (exercises.length === 0) {
    return (
      <div className="empty-state max-w-[560px] text-left">
        <p className="text-lg font-semibold mb-2">Nothing to practise just now</p>
        <p className="text-muted mb-5">
          Read a little more and look up any word you are unsure of, and it will appear here.
        </p>
        <button type="button" className="btn btn-secondary" onClick={onFinish}>
          Back to practice
        </button>
      </div>
    );
  }

  if (done) {
    const total = exercises.length;
    return (
      <div className="card max-w-[560px]">
        <h1 className="text-2xl font-bold mb-2">Practice finished</h1>
        <p className="text-lg mb-5">
          {correct} of {total} right today.
        </p>
        <p className="text-muted leading-relaxed mb-6">
          The ones you found hard will come back sooner, and the ones you knew will come back much
          later. That is the whole idea.
        </p>
        <button type="button" className="btn" onClick={onFinish}>
          Done
        </button>
      </div>
    );
  }

  const exercise = exercises[index]!;
  const options = exercise.payload.options ?? [];
  const spokenWord = exercise.payload.word ?? null;
  const speechAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;

  function speakWord() {
    if (!spokenWord || typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(spokenWord);
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  }

  async function answer(choice: string) {
    if (result) return;

    try {
      const outcome = await api<AttemptResult>(API.practice.attempts, {
        method: 'POST',
        body: {
          exerciseId: exercise.id,
          practiceSessionId: data!.session.id,
          response: choice,
          timeMs: Date.now() - startedAt.current,
          quality: 0,
        },
      });

      setResult(outcome);
      if (outcome.isCorrect) setCorrect((count) => count + 1);
    } catch {
      setError('We could not save that answer.');
    }
  }

  function next() {
    if (index + 1 >= exercises.length) {
      void api(`${API.practice.sessions}/${data!.session.id}/finish`, { method: 'POST' }).catch(
        () => undefined,
      );
      setDone(true);
      return;
    }

    setIndex((current) => current + 1);
    setResult(null);
    setTyped('');
    startedAt.current = Date.now();
  }

  return (
    <div className="max-w-[760px]">
      <div className="flex items-center gap-4 mb-6">
        <button type="button" className="btn btn-quiet" onClick={onFinish}>
          Leave practice
        </button>
        <div
          className="flex-1 h-2 bg-bg rounded-full overflow-hidden"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={exercises.length}
          aria-valuenow={index + 1}
          aria-label="Practice progress"
        >
          <div
            className="h-full bg-accent transition-all"
            style={{ width: `${((index + 1) / exercises.length) * 100}%` }}
          />
        </div>
        <span className="text-sm text-muted whitespace-nowrap">
          {index + 1} of {exercises.length}
        </span>
      </div>

      <div className="card">
        <p className="text-xs uppercase tracking-wider text-muted mb-1">
          {exercise.type === 'COMPREHENSION_MCQ'
            ? 'Questions on what you read'
            : exercise.type === 'SPELLING'
              ? 'Spelling'
              : 'Spot the word'}
        </p>
        <h1 className="text-xl font-semibold mb-5">
          {exercise.type === 'COMPREHENSION_MCQ'
            ? exercise.prompt
            : exercise.type === 'SPELLING'
              ? 'Listen, then type the word'
              : 'Which word did you hear?'}
        </h1>

        {spokenWord && exercise.type !== 'COMPREHENSION_MCQ' && (
          <div className="mb-7">
            <button
              type="button"
              className="btn btn-secondary min-h-[56px] px-7 text-lg"
              onClick={speakWord}
            >
              <span aria-hidden="true">&#9654;</span> Play the word
            </button>
            {!speechAvailable && (
              <p className="alert alert-note mt-3 mb-0">
                This browser cannot speak, so the word is shown instead:{' '}
                <strong className="font-reader">{spokenWord}</strong>
              </p>
            )}
          </div>
        )}

        {exercise.type === 'SPELLING' ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (typed.trim().length > 0) void answer(typed);
            }}
          >
            <label htmlFor="spelling" className="field-label">
              Type what you heard
            </label>
            <input
              id="spelling"
              type="text"
              className="input font-reader text-xl max-w-[420px]"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              value={typed}
              disabled={result !== null}
              onChange={(event) => setTyped(event.target.value)}
            />
            <p className="field-hint">
              Spelling help is turned off here on purpose, so the word is yours to work out.
            </p>
            <button
              type="submit"
              className="btn mt-4"
              disabled={result !== null || typed.trim() === ''}
            >
              Check it
            </button>
          </form>
        ) : (
          <div role="group" aria-label="Choose your answer" className="grid gap-3 sm:grid-cols-2">
            {options.map((option) => {
              const isAnswer = result && option === result.correctAnswer;
              const chosenWrong = result && !result.isCorrect && !isAnswer;

              return (
                <button
                  key={option}
                  type="button"
                  className="btn btn-quiet min-h-[72px] text-xl font-reader"
                  style={
                    isAnswer
                      ? { borderColor: 'var(--nr-success)', background: '#eaf6ef' }
                      : chosenWrong
                        ? { opacity: 0.55 }
                        : undefined
                  }
                  onClick={() => void answer(option)}
                  disabled={result !== null}
                >
                  {option}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {result && (
        <div
          className="card mt-4"
          style={
            result.isCorrect
              ? { borderColor: '#bfe0cd', background: '#eaf6ef' }
              : { borderColor: '#f3c7c3', background: '#fdecea' }
          }
        >
          <h2 className="text-lg font-semibold mb-2">
            {result.spelling
              ? result.spelling.verdict === 'correct'
                ? 'Spelled right'
                : result.spelling.verdict === 'nearly'
                  ? 'Very close'
                  : 'Not quite'
              : result.isCorrect
                ? 'That is the one'
                : 'Not this time'}
          </h2>
          <p className="leading-relaxed mb-4">
            {result.spelling
              ? result.spelling.message
              : result.isCorrect
                ? 'Well done.'
                : `It was ${result.correctAnswer ?? 'the other one'}. Have a look at it again.`}
          </p>

          {result.spelling && (
            <p
              className="font-reader text-2xl tracking-wide mb-4"
              aria-label={`The word is ${result.correctAnswer ?? ''}`}
            >
              {result.spelling.letters.map((entry, position) => (
                <span
                  key={position}
                  style={{
                    color: entry.correct ? 'var(--nr-success)' : 'var(--nr-danger)',
                    textDecoration: entry.correct ? 'none' : 'underline',
                  }}
                >
                  {entry.letter}
                </span>
              ))}
              {result.spelling.syllables.length > 1 && (
                <span className="block text-sm text-muted mt-2 tracking-normal">
                  In parts: {result.spelling.syllables.join('‐')}
                </span>
              )}
            </p>
          )}
          <div className="flex flex-wrap gap-3 items-center">
            <button type="button" className="btn" onClick={next}>
              {index + 1 >= exercises.length ? 'Finish' : 'Next'}
            </button>
            {result.returnsIn && (
              <span className="text-sm text-muted">
                You will see this one again {result.returnsIn}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
