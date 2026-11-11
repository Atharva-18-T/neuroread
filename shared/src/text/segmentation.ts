import { splitSentences } from './readability.js';

/**
 * Offsets for speech highlighting (plan sections 9.3 and 9.4).
 *
 * The reader renders one span per word and one per sentence. Speech reports
 * progress as a character index into whatever it was given, so both sides need
 * to agree on exactly where every sentence and word starts in the source text.
 * Splitting into strings is not enough — the offsets are the point.
 */

export interface TextRange {
  start: number;
  /** Exclusive. */
  end: number;
  text: string;
}

export interface SentenceRange extends TextRange {
  /** Word ranges, with offsets relative to the whole text, not the sentence. */
  words: TextRange[];
}

export interface ParagraphRange extends TextRange {
  sentences: SentenceRange[];
}

/** Word ranges within a slice of text, offset into the original. */
export function wordRanges(text: string, offset = 0): TextRange[] {
  const ranges: TextRange[] = [];

  for (const match of text.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)) {
    const start = match.index ?? 0;
    ranges.push({
      start: offset + start,
      end: offset + start + match[0].length,
      text: match[0],
    });
  }

  return ranges;
}

/**
 * Sentences with their offsets, using the same splitter the readability score
 * uses so the two can never disagree about where a sentence ends.
 */
export function sentenceRanges(text: string, offset = 0): SentenceRange[] {
  const ranges: SentenceRange[] = [];
  let cursor = 0;

  for (const sentence of splitSentences(text)) {
    const found = text.indexOf(sentence, cursor);
    const start = found === -1 ? cursor : found;
    const end = start + sentence.length;
    cursor = end;

    ranges.push({
      start: offset + start,
      end: offset + end,
      text: sentence,
      words: wordRanges(sentence, offset + start),
    });
  }

  return ranges;
}

/**
 * The structure the reader renders: paragraphs, then sentences, then words,
 * every one carrying its offset in the original text.
 *
 * Blank lines separate paragraphs. A single newline inside a paragraph is
 * treated as a wrap, not a break, because that is how extracted PDF text
 * usually arrives.
 */
export function paragraphRanges(text: string): ParagraphRange[] {
  const paragraphs: ParagraphRange[] = [];
  const pattern = /[^\n]+(?:\n(?!\s*\n)[^\n]+)*/g;

  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0;
    const raw = match[0];
    if (raw.trim().length === 0) continue;

    paragraphs.push({
      start,
      end: start + raw.length,
      text: raw,
      sentences: sentenceRanges(raw, start),
    });
  }

  return paragraphs;
}

/** Index of the sentence containing an offset, or -1. */
export function sentenceAtOffset(sentences: SentenceRange[], offset: number): number {
  return sentences.findIndex((sentence) => offset >= sentence.start && offset < sentence.end);
}

/**
 * Maps a character index reported by speech back to a word.
 *
 * Boundary events give an index into the utterance, so the caller adds the
 * sentence's own offset first. The index can land mid-word or on a space, so
 * this takes the word containing it, else the next one to start.
 */
export function wordAtOffset(words: TextRange[], offset: number): number {
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i]!;
    if (offset < word.end) return i;
  }
  return words.length - 1;
}
