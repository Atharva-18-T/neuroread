import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import {
  gradeLabel,
  API,
  paragraphRanges,
  readingEaseLabel,
  type Annotation,
  type DocumentDetail,
  type SentenceRange,
} from '@neuroread/shared';
import { ApiRequestError, api } from '../lib/api.js';
import { usePreferences } from '../lib/preferences.js';
import { SpeechReader, isSpeechSupported, loadVoices, type SpeechState } from '../lib/speech.js';
import { ReaderText } from '../components/ReaderText.js';
import { ReadingRuler } from '../components/ReadingRuler.js';
import { AssistantPanel } from '../components/AssistantPanel.js';

export function ReaderPage() {
  const { documentId } = useParams<{ documentId: string }>();
  const prefs = usePreferences((state) => state.prefs);
  const updatePrefs = usePreferences((state) => state.update);

  const surfaceRef = useRef<HTMLDivElement>(null);
  const readerRef = useRef<SpeechReader | null>(null);
  const sessionIdRef = useRef<string | null>(null);

  const [speechState, setSpeechState] = useState<SpeechState>('idle');
  const [activeSentence, setActiveSentence] = useState<number | null>(null);
  const [activeWord, setActiveWord] = useState<number | null>(null);
  const [detectedMode, setDetectedMode] = useState<'WORD' | 'SENTENCE' | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selection, setSelection] = useState('');
  const [selectionRange, setSelectionRange] = useState<{ start: number; end: number } | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);

  const { data, isPending, error } = useQuery({
    queryKey: ['document', documentId],
    queryFn: () => api<DocumentDetail>(API.documents.byId(documentId as string)),
    enabled: Boolean(documentId),
    retry: false,
  });

  const { data: highlightData, refetch: refetchHighlights } = useQuery({
    queryKey: ['annotations', documentId],
    queryFn: () =>
      api<{ annotations: Annotation[] }>(API.annotations.list, {
        query: { documentId: documentId as string },
      }),
    enabled: Boolean(documentId),
    retry: false,
  });

  const highlights = highlightData?.annotations ?? [];

  const paragraphs = useMemo(() => (data ? paragraphRanges(data.extractedText) : []), [data]);

  const sentences = useMemo<SentenceRange[]>(
    () => paragraphs.flatMap((paragraph) => paragraph.sentences),
    [paragraphs],
  );

  // --- Speech ------------------------------------------------------------

  useEffect(() => {
    void loadVoices().then(setVoices);
  }, []);

  useEffect(() => {
    const reader = new SpeechReader({
      onSentence: (index) => {
        setActiveSentence(index);
        setActiveWord(null);
      },
      onWord: (_sentence, wordIndex) => setActiveWord(wordIndex),
      onState: setSpeechState,
      onModeDetected: setDetectedMode,
      onFinish: () => {
        setActiveSentence(null);
        setActiveWord(null);
      },
    });

    readerRef.current = reader;
    return () => reader.stop();
  }, []);

  useEffect(() => {
    readerRef.current?.setOptions({
      rate: prefs.speechRate,
      pitch: prefs.speechPitch,
      voiceUri: prefs.speechVoiceUri,
    });
  }, [prefs.speechRate, prefs.speechPitch, prefs.speechVoiceUri]);

  const play = useCallback(() => {
    if (speechState === 'paused') {
      readerRef.current?.resume();
      return;
    }
    readerRef.current?.start(sentences, activeSentence ?? 0);
  }, [activeSentence, sentences, speechState]);

  // --- Reading session ---------------------------------------------------

  useEffect(() => {
    if (!documentId || !data) return;

    let cancelled = false;

    api<{ id: string }>(API.reading.sessions, {
      method: 'POST',
      body: { documentId },
    })
      .then((session) => {
        if (!cancelled) sessionIdRef.current = session.id;
      })
      .catch(() => undefined);

    // Words read is estimated from how far the reader has got, which is the
    // honest available measure: we know what was displayed, not what was read.
    const heartbeat = setInterval(() => {
      const id = sessionIdRef.current;
      if (!id) return;

      const reached = activeSentenceRef.current ?? 0;
      const wordsRead = sentences
        .slice(0, reached + 1)
        .reduce((sum, sentence) => sum + sentence.words.length, 0);

      void api(API.reading.sessionById(id), {
        method: 'PATCH',
        body: { wordsRead, completed: reached >= sentences.length - 1, finish: false },
      }).catch(() => undefined);
    }, 20_000);

    return () => {
      cancelled = true;
      clearInterval(heartbeat);

      const id = sessionIdRef.current;
      if (id) {
        const reached = activeSentenceRef.current ?? 0;
        void api(API.reading.sessionById(id), {
          method: 'PATCH',
          body: {
            wordsRead: sentences
              .slice(0, reached + 1)
              .reduce((sum, sentence) => sum + sentence.words.length, 0),
            completed: reached >= sentences.length - 1,
            finish: true,
          },
        }).catch(() => undefined);
      }
    };
  }, [data, documentId, sentences]);

  // Kept in a ref so the heartbeat reads the latest value without restarting.
  const activeSentenceRef = useRef<number | null>(null);
  useEffect(() => {
    activeSentenceRef.current = activeSentence;

    if (!documentId || activeSentence === null || sentences.length === 0) return;
    const percent = Math.round(((activeSentence + 1) / sentences.length) * 100);

    void api(API.reading.progress(documentId), {
      method: 'PUT',
      body: {
        lastCharOffset: sentences[activeSentence]?.start ?? 0,
        lastParagraphIndex: 0,
        percentComplete: percent,
      },
    }).catch(() => undefined);
  }, [activeSentence, documentId, sentences]);

  // --- Selection ---------------------------------------------------------

  // Selection is read from the document rather than from handlers on the
  // reading surface. A click handler on a span is invisible to anyone not
  // using a mouse, and selectionchange fires for keyboard selection too.
  useEffect(() => {
    const onSelectionChange = () => {
      const selected = window.getSelection();
      if (!selected || selected.isCollapsed) return;

      const text = selected.toString().trim();
      const within = selected.anchorNode && surfaceRef.current?.contains(selected.anchorNode);
      if (text.length === 0 || !within) return;

      setSelection(text);

      // Offsets are found by searching the source text for the selected
      // string. The rendered spans carry syllable hyphens and fixation
      // wrappers, so walking the DOM would give offsets that do not match
      // what is stored.
      const found = data?.extractedText.indexOf(text) ?? -1;
      setSelectionRange(found === -1 ? null : { start: found, end: found + text.length });
    };

    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, [data]);

  const askAboutWord = useCallback((word: string) => {
    setSelection(word);
    setSelectionRange(null);
    setPanelOpen(true);
  }, []);

  // --- Render ------------------------------------------------------------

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
        <Link to="/library" className="btn btn-secondary">
          Back to my library
        </Link>
      </div>
    );
  }

  const speechAvailable = isSpeechSupported();
  const grade = data.fleschKincaidGrade;

  return (
    <>
      <div className="flex flex-wrap gap-4 items-start justify-between mb-4">
        <div className="min-w-0">
          <Link to="/library" className="text-sm no-underline hover:underline">
            &larr; My library
          </Link>
          <h1 className="text-2xl font-bold mt-1.5 mb-1">{data.title}</h1>
          <p className="text-sm text-muted">
            {data.wordCount.toLocaleString()} words
            {grade !== null && <> &middot; reading grade {gradeLabel(grade)}</>}
            {data.fleschReadingEase !== null && (
              <> &middot; {readingEaseLabel(data.fleschReadingEase).toLowerCase()}</>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={prefs.rulerEnabled}
              onChange={(e) => void updatePrefs({ rulerEnabled: e.target.checked })}
            />
            Ruler
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={prefs.syllableSplit}
              onChange={(e) => void updatePrefs({ syllableSplit: e.target.checked })}
            />
            Syllables
          </label>
          <Link to="/settings/reading" className="btn btn-quiet">
            Aa Text
          </Link>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setPanelOpen((open) => !open)}
            aria-expanded={panelOpen}
          >
            Ask
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex-[999_1_560px] min-w-0">
          <div
            ref={surfaceRef}
            className="nr-reader-surface relative rounded-md py-8"
            data-reader-theme={prefs.theme}
          >
            <ReadingRuler
              containerRef={surfaceRef}
              enabled={prefs.rulerEnabled}
              heightPx={prefs.rulerHeightPx}
              opacity={prefs.rulerOpacity}
              tint={prefs.rulerTint}
              followSelector={
                activeSentence === null ? null : `[data-sentence-index="${activeSentence}"]`
              }
            />

            <ReaderText
              paragraphs={paragraphs}
              activeSentence={activeSentence}
              activeWord={activeWord}
              syllableSplit={prefs.syllableSplit}
              fixationBold={prefs.fixationBold}
              highlights={highlights}
              onWordClick={askAboutWord}
            />
          </div>

          {/* Playback controls */}
          <div className="mt-4 border border-border rounded-md bg-surface p-3">
            {!speechAvailable ? (
              <p className="alert alert-note m-0">
                This browser cannot read text aloud. Everything else on this page still works.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-quiet"
                    aria-label="Previous sentence"
                    onClick={() => readerRef.current?.skip(-1)}
                  >
                    &#9664;&#9664;
                  </button>

                  {speechState === 'speaking' ? (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => readerRef.current?.pause()}
                    >
                      Pause
                    </button>
                  ) : (
                    <button type="button" className="btn" onClick={play}>
                      {speechState === 'paused' ? 'Carry on' : 'Read aloud'}
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn-quiet"
                    aria-label="Next sentence"
                    onClick={() => readerRef.current?.skip(1)}
                  >
                    &#9654;&#9654;
                  </button>

                  <button
                    type="button"
                    className="btn btn-quiet"
                    onClick={() => {
                      readerRef.current?.stop();
                      setActiveSentence(null);
                    }}
                  >
                    Stop
                  </button>

                  <span className="flex items-center gap-2 ml-auto">
                    <label htmlFor="rate" className="text-sm text-muted">
                      Speed
                    </label>
                    <input
                      id="rate"
                      type="range"
                      min={0.5}
                      max={2}
                      step={0.1}
                      value={prefs.speechRate}
                      onChange={(e) => void updatePrefs({ speechRate: Number(e.target.value) })}
                      onMouseUp={() => readerRef.current?.restartCurrent()}
                      className="w-28"
                    />
                    <span className="text-sm w-10">{prefs.speechRate.toFixed(1)}x</span>
                  </span>

                  {voices.length > 0 && (
                    <span className="flex items-center gap-2">
                      <label htmlFor="voice" className="text-sm text-muted">
                        Voice
                      </label>
                      <select
                        id="voice"
                        className="input w-auto"
                        value={prefs.speechVoiceUri ?? ''}
                        onChange={(e) => {
                          void updatePrefs({ speechVoiceUri: e.target.value || null });
                          readerRef.current?.restartCurrent();
                        }}
                      >
                        <option value="">Default</option>
                        {voices.map((voice) => (
                          <option key={voice.voiceURI} value={voice.voiceURI}>
                            {voice.name}
                          </option>
                        ))}
                      </select>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 mt-3">
                  <div
                    className="flex-1 h-2 bg-bg rounded-full overflow-hidden min-w-[160px]"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={sentences.length}
                    aria-valuenow={(activeSentence ?? -1) + 1}
                    aria-label="Reading position"
                  >
                    <div
                      className="h-full bg-accent transition-all"
                      style={{
                        width: `${sentences.length === 0 ? 0 : (((activeSentence ?? -1) + 1) / sentences.length) * 100}%`,
                      }}
                    />
                  </div>
                  <span className="text-sm text-muted">
                    {activeSentence === null
                      ? `${sentences.length} sentences`
                      : `Sentence ${activeSentence + 1} of ${sentences.length}`}
                  </span>
                  {detectedMode && (
                    <span className="alert alert-note py-1 px-2.5 text-xs m-0">
                      {detectedMode === 'WORD'
                        ? 'Word highlighting on'
                        : 'This voice marks sentences, not words'}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {panelOpen && (
          <AssistantPanel
            documentId={documentId ?? null}
            passage={selection || data.extractedText.slice(0, 4000)}
            isSelection={selection.length > 0}
            selectionRange={selectionRange}
            onHighlighted={() => void refetchHighlights()}
            onClose={() => setPanelOpen(false)}
          />
        )}
      </div>
    </>
  );
}
