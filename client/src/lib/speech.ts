import type { SentenceRange } from '@neuroread/shared';

/**
 * Text-to-speech with synchronised highlighting (plan sections 9.3 and 9.4).
 *
 * Two decisions shape this file.
 *
 * One utterance per sentence, queued one at a time. Speaking a whole document
 * as a single utterance makes sentence highlighting impossible, makes
 * pause and resume sluggish, and runs into the long-utterance cut-off some
 * browsers have. Chaining short utterances avoids all three.
 *
 * Word highlighting is a runtime upgrade, not an assumption. Browsers differ
 * on whether `onboundary` fires at all, and the difference is per voice rather
 * than per browser, so the mode is detected from the first utterance that
 * speaks and reported to the UI. Sentence highlighting works everywhere and is
 * the floor.
 */

export type HighlightMode = 'WORD' | 'SENTENCE';
export type SpeechState = 'idle' | 'speaking' | 'paused';

export interface SpeechOptions {
  rate: number;
  pitch: number;
  voiceUri: string | null;
}

export interface SpeechCallbacks {
  onSentence: (index: number) => void;
  /** Index into the sentence's own word list, or null between words. */
  onWord: (sentenceIndex: number, wordIndex: number | null) => void;
  onState: (state: SpeechState) => void;
  onModeDetected: (mode: HighlightMode) => void;
  onFinish: () => void;
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/**
 * Voices load asynchronously in most browsers, and getVoices() returns an
 * empty list until they do.
 */
export function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!isSpeechSupported()) return Promise.resolve([]);

  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return Promise.resolve(existing);

  return new Promise((resolve) => {
    const timeout = setTimeout(() => resolve(window.speechSynthesis.getVoices()), 1000);

    window.speechSynthesis.addEventListener(
      'voiceschanged',
      () => {
        clearTimeout(timeout);
        resolve(window.speechSynthesis.getVoices());
      },
      { once: true },
    );
  });
}

export class SpeechReader {
  private sentences: SentenceRange[] = [];
  private options: SpeechOptions = { rate: 1, pitch: 1, voiceUri: null };
  private callbacks: SpeechCallbacks;
  private index = 0;
  private state: SpeechState = 'idle';
  private boundarySeen = false;
  private modeReported = false;
  /** Guards against the onend of a cancelled utterance advancing the queue. */
  private generation = 0;

  constructor(callbacks: SpeechCallbacks) {
    this.callbacks = callbacks;
  }

  get currentIndex(): number {
    return this.index;
  }

  setOptions(options: SpeechOptions): void {
    this.options = options;
  }

  /** Starts from a sentence, cancelling anything already in progress. */
  start(sentences: SentenceRange[], fromIndex = 0): void {
    if (!isSpeechSupported()) return;

    this.sentences = sentences;
    this.index = Math.max(0, Math.min(fromIndex, sentences.length - 1));
    this.generation += 1;
    this.boundarySeen = false;
    this.modeReported = false;

    window.speechSynthesis.cancel();
    this.speakCurrent();
  }

  pause(): void {
    if (!isSpeechSupported() || this.state !== 'speaking') return;
    window.speechSynthesis.pause();
    this.setState('paused');
  }

  resume(): void {
    if (!isSpeechSupported() || this.state !== 'paused') return;
    window.speechSynthesis.resume();
    this.setState('speaking');
  }

  stop(): void {
    if (!isSpeechSupported()) return;
    this.generation += 1;
    window.speechSynthesis.cancel();
    this.setState('idle');
    this.callbacks.onWord(this.index, null);
  }

  /** Jumps by whole sentences, which is what the skip buttons do. */
  skip(delta: number): void {
    if (this.sentences.length === 0) return;

    const next = this.index + delta;
    if (next < 0 || next >= this.sentences.length) {
      this.stop();
      this.callbacks.onFinish();
      return;
    }

    this.start(this.sentences, next);
  }

  /** Re-applies rate, pitch or voice mid-sentence by restarting it. */
  restartCurrent(): void {
    if (this.state === 'idle') return;
    this.start(this.sentences, this.index);
  }

  private setState(state: SpeechState): void {
    this.state = state;
    this.callbacks.onState(state);
  }

  private speakCurrent(): void {
    const sentence = this.sentences[this.index];
    if (!sentence) {
      this.setState('idle');
      this.callbacks.onFinish();
      return;
    }

    const generation = this.generation;
    const utterance = new SpeechSynthesisUtterance(sentence.text);

    utterance.rate = this.options.rate;
    utterance.pitch = this.options.pitch;

    if (this.options.voiceUri) {
      const voice = window.speechSynthesis
        .getVoices()
        .find((candidate) => candidate.voiceURI === this.options.voiceUri);
      if (voice) utterance.voice = voice;
    }

    utterance.onstart = () => {
      if (generation !== this.generation) return;
      this.setState('speaking');
      this.callbacks.onSentence(this.index);
    };

    utterance.onboundary = (event) => {
      if (generation !== this.generation) return;
      if (event.name && event.name !== 'word') return;

      this.boundarySeen = true;
      if (!this.modeReported) {
        this.modeReported = true;
        this.callbacks.onModeDetected('WORD');
      }

      // charIndex is relative to this utterance; the word list is relative to
      // the whole document, so shift by the sentence's own start.
      const absolute = sentence.start + event.charIndex;
      const wordIndex = sentence.words.findIndex((word) => absolute < word.end);
      this.callbacks.onWord(this.index, wordIndex === -1 ? null : wordIndex);
    };

    utterance.onend = () => {
      if (generation !== this.generation) return;

      // No boundary event for a whole sentence means this voice does not
      // report words. Say so once, so the UI can stop promising it.
      if (!this.modeReported) {
        this.modeReported = true;
        this.callbacks.onModeDetected(this.boundarySeen ? 'WORD' : 'SENTENCE');
      }

      this.callbacks.onWord(this.index, null);
      this.index += 1;
      this.speakCurrent();
    };

    utterance.onerror = (event) => {
      if (generation !== this.generation) return;
      // "interrupted" and "canceled" are what stop() and skip() produce.
      if (event.error === 'interrupted' || event.error === 'canceled') return;

      console.error('Speech failed', event.error);
      this.setState('idle');
      this.callbacks.onFinish();
    };

    window.speechSynthesis.speak(utterance);
  }
}
