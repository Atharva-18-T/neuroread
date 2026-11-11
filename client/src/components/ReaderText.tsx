import { memo, useMemo } from 'react';
import {
  hyphenateWord,
  type Annotation,
  type ParagraphRange,
  type TextRange,
} from '@neuroread/shared';

/**
 * The reading surface.
 *
 * Every word is its own span so speech can highlight it, the ruler can find
 * it, and tapping it can ask for help. The spans are built once per document
 * and never rebuilt by a preference change — presentation comes from CSS
 * variables, so moving a slider is a style recalculation rather than a
 * re-render of several thousand nodes.
 */

export interface ReaderTextProps {
  paragraphs: ParagraphRange[];
  /** Global sentence index currently being spoken. */
  activeSentence: number | null;
  /** Index within that sentence, when the voice reports words. */
  activeWord: number | null;
  syllableSplit: boolean;
  fixationBold: boolean;
  /** Saved highlights, drawn behind the words they cover. */
  highlights?: Annotation[];
  onWordClick?: (word: string) => void;
}

const SYLLABLE_MIN_LENGTH = 6;

/** E12: emphasises the opening of each word. Evidence is mixed; it is opt-in. */
function fixationSplit(display: string): [string, string] {
  const letters = display.replace(/‐/g, '').length;
  const boldLetters = Math.max(1, Math.round(letters * 0.4));

  let seen = 0;
  for (let i = 0; i < display.length; i += 1) {
    if (display[i] !== '‐') seen += 1;
    if (seen >= boldLetters) return [display.slice(0, i + 1), display.slice(i + 1)];
  }
  return [display, ''];
}

const Word = memo(function Word({
  word,
  isActive,
  highlightColor,
  syllableSplit,
  fixationBold,
  onWordClick,
}: {
  word: TextRange;
  isActive: boolean;
  highlightColor?: string;
  syllableSplit: boolean;
  fixationBold: boolean;
  /** Saved highlights, drawn behind the words they cover. */
  highlights?: Annotation[];
  onWordClick?: (word: string) => void;
}) {
  const display =
    syllableSplit && word.text.length >= SYLLABLE_MIN_LENGTH ? hyphenateWord(word.text) : word.text;

  const content = fixationBold
    ? (() => {
        const [lead, rest] = fixationSplit(display);
        return (
          <>
            <span className="nr-fixation">{lead}</span>
            {rest}
          </>
        );
      })()
    : display;

  // A plain span when there is nothing to click: a button per word would put
  // several thousand tab stops in the way of reading the page.
  if (!onWordClick) {
    return (
      <span
        className="nr-word"
        data-spoken={isActive ? 'true' : undefined}
        style={highlightColor && !isActive ? { background: highlightColor } : undefined}
      >
        {content}
      </span>
    );
  }

  return (
    <button
      type="button"
      className="nr-word nr-word-button"
      data-spoken={isActive ? 'true' : undefined}
      onClick={() => onWordClick(word.text)}
      tabIndex={-1}
      aria-label={`Look up ${word.text}`}
    >
      {content}
    </button>
  );
});

export const ReaderText = memo(function ReaderText({
  paragraphs,
  activeSentence,
  activeWord,
  syllableSplit,
  fixationBold,
  highlights = [],
  onWordClick,
}: ReaderTextProps) {
  // Global sentence numbering, so speech and rendering agree on indices.
  const numbered = useMemo(() => {
    let index = 0;
    return paragraphs.map((paragraph) => ({
      ...paragraph,
      sentences: paragraph.sentences.map((sentence) => ({
        ...sentence,
        globalIndex: index++,
      })),
    }));
  }, [paragraphs]);

  return (
    <>
      {numbered.map((paragraph, paragraphIndex) => (
        <p key={paragraphIndex}>
          {paragraph.sentences.map((sentence) => {
            const isActive = sentence.globalIndex === activeSentence;

            return (
              <span
                key={sentence.globalIndex}
                className="nr-sentence"
                data-sentence-index={sentence.globalIndex}
                data-spoken={isActive ? 'true' : undefined}
              >
                {sentence.words.map((word, wordIndex) => {
                  const covering = highlights.find(
                    (mark) => word.start >= mark.startOffset && word.end <= mark.endOffset,
                  );
                  const gap = sentence.text.slice(
                    (sentence.words[wordIndex - 1]?.end ?? sentence.start) - sentence.start,
                    word.start - sentence.start,
                  );

                  return (
                    <span key={word.start}>
                      {gap}
                      <Word
                        word={word}
                        highlightColor={covering?.color}
                        isActive={isActive && wordIndex === activeWord}
                        syllableSplit={syllableSplit}
                        fixationBold={fixationBold}
                        onWordClick={onWordClick}
                      />
                    </span>
                  );
                })}
                {sentence.text.slice(
                  (sentence.words.at(-1)?.end ?? sentence.start) - sentence.start,
                )}{' '}
              </span>
            );
          })}
        </p>
      ))}
    </>
  );
});
