import { scoreReadability, splitSentences, splitWords } from '../text/readability.js';
import { splitWordIntoSyllables } from '../text/syllables.js';

/**
 * Rule-based text simplification.
 *
 * This is what the mock AI provider runs, and the mock is the primary demo
 * path (plan section 14) — a viva cannot depend on a free API tier staying up.
 * So it has to genuinely simplify rather than return a canned string, and the
 * measured grade-level drop has to be real, because that number goes in the
 * report.
 *
 * Two levers, both of which move Flesch-Kincaid in the right direction:
 * shorter sentences reduce words per sentence, and plainer words reduce
 * syllables per word.
 */

/**
 * Everyday replacements for common academic vocabulary.
 *
 * Deliberately excludes subject terms such as "evaporation" or "precipitation".
 * A science passage exists to teach those words, and swapping them for a loose
 * paraphrase removes the fact the sentence was carrying — the brief requires
 * simplification to preserve meaning, not just to shorten words.
 */
const PLAIN_WORDS: Readonly<Record<string, string>> = {
  additional: 'extra',
  aforementioned: 'named above',
  approximately: 'about',
  ascertain: 'find out',
  assistance: 'help',
  attempt: 'try',
  commence: 'start',
  component: 'part',
  comprehend: 'understand',
  concerning: 'about',
  consequently: 'so',
  considerable: 'large',
  constitutes: 'is',
  demonstrate: 'show',
  determine: 'decide',
  discontinue: 'stop',
  endeavour: 'try',
  endeavor: 'try',
  establish: 'set up',
  examine: 'look at',
  expenditure: 'spending',
  facilitate: 'help',
  frequently: 'often',
  fundamental: 'basic',
  furthermore: 'also',
  however: 'but',
  implement: 'carry out',
  implementation: 'carrying out',
  indicate: 'show',
  initial: 'first',
  initiate: 'start',
  insufficient: 'not enough',
  magnitude: 'size',
  methodology: 'method',
  modification: 'change',
  modifications: 'changes',
  necessitate: 'need',
  necessitated: 'needed',
  nevertheless: 'even so',
  notwithstanding: 'despite',
  numerous: 'many',
  objective: 'aim',
  obtain: 'get',
  occur: 'happen',
  participate: 'take part',
  perform: 'do',
  permit: 'let',
  possess: 'have',
  previously: 'before',
  principal: 'main',
  prior: 'before',
  purchase: 'buy',
  regarding: 'about',
  reside: 'live',
  substantial: 'large',
  sufficient: 'enough',
  terminate: 'end',
  therefore: 'so',
  transmit: 'send',
  utilise: 'use',
  utilize: 'use',
  velocity: 'speed',
};

/** Points at which a long sentence can be cut into two readable ones. */
const SPLIT_CONNECTORS = [
  ', and ',
  ', but ',
  ', which ',
  ', because ',
  ', so ',
  ', although ',
  '; ',
];

/**
 * After ", and " the second half often shares the first half's subject —
 * "the water warms, and rises into the air" — so cutting there produces the
 * fragment "Rises into the air." A clause that can stand alone almost always
 * opens with a subject, so the tail is only split off when it starts with one
 * of these. Subordinators like "which" and "because" carry their own subject
 * and need no check.
 */
const SUBJECT_STARTERS = new Set([
  'i',
  'you',
  'he',
  'she',
  'it',
  'we',
  'they',
  'this',
  'that',
  'these',
  'those',
  'the',
  'a',
  'an',
  'some',
  'many',
  'most',
  'each',
  'every',
  'there',
  'his',
  'her',
  'its',
  'their',
  'our',
  'my',
  'people',
  'water',
  'plants',
  'one',
  'both',
  'no',
  'nothing',
  'someone',
  'everyone',
  'who',
  'what',
]);

const SHARED_SUBJECT_CONNECTORS = new Set([', and ', ', but ', ', so ']);

/**
 * What the new sentence has to start with once the connector is cut away.
 *
 * "vapour, which is water" loses its subject if the connector simply goes:
 * the tail becomes "Is water". The relative pronoun has to be replaced with
 * something that refers back, not deleted.
 */
const TAIL_PREFIX: Readonly<Record<string, string>> = {
  ', which ': 'It ',
  ', because ': 'This is because ',
  ', although ': 'But ',
  ', so ': 'So ',
  ', but ': 'But ',
  ', and ': '',
  '; ': '',
};

/** Words that introduce a definition: what follows is being taught, not used. */
const DEFINING_WORDS = new Set(['called', 'termed', 'named', 'as', 'means', 'meaning']);

function replacePlainWords(text: string): string {
  // Tracks the previous word so a term being defined can be left alone.
  let previous = '';

  return text.replace(/\p{L}+/gu, (word) => {
    const before = previous;
    previous = word.toLowerCase();

    const replacement = PLAIN_WORDS[word.toLowerCase()];
    if (!replacement) return word;

    // "a process called transpiration" keeps its term.
    if (DEFINING_WORDS.has(before)) return word;

    // Keep the original capitalisation so sentences still start with a capital.
    if (word[0] === word[0]?.toUpperCase()) {
      return replacement.charAt(0).toUpperCase() + replacement.slice(1);
    }
    return replacement;
  });
}

/** Drops a parenthetical aside, which is nearly always a digression. */
function removeAsides(text: string): string {
  return text.replace(/\s*\([^)]{0,120}\)/g, '').replace(/\s{2,}/g, ' ');
}

function splitLongSentence(sentence: string, maxWords: number): string[] {
  if (splitWords(sentence).length <= maxWords) return [sentence];

  for (const connector of SPLIT_CONNECTORS) {
    const at = sentence.indexOf(connector);
    if (at <= 0) continue;

    const head = sentence.slice(0, at).trim();
    let tail = sentence.slice(at + connector.length).trim();
    if (splitWords(head).length < 4 || splitWords(tail).length < 4) continue;

    if (SHARED_SUBJECT_CONNECTORS.has(connector)) {
      const firstWord = splitWords(tail)[0]?.toLowerCase() ?? '';
      if (!SUBJECT_STARTERS.has(firstWord)) continue;
    }

    const prefix = TAIL_PREFIX[connector] ?? '';
    tail = prefix === '' ? tail.charAt(0).toUpperCase() + tail.slice(1) : prefix + tail;

    const headPunctuated = /[.!?]$/.test(head) ? head : `${head}.`;

    return [headPunctuated, ...splitLongSentence(tail, maxWords)];
  }

  return [sentence];
}

export interface SimplifyOptions {
  /** Sentences longer than this are candidates for splitting. */
  maxWordsPerSentence?: number;
}

export function simplifyText(
  text: string,
  { maxWordsPerSentence = 14 }: SimplifyOptions = {},
): string {
  const sentences = splitSentences(removeAsides(text));

  const rewritten = sentences
    .flatMap((sentence) => splitLongSentence(sentence, maxWordsPerSentence))
    .map((sentence) => replacePlainWords(sentence).trim())
    .filter((sentence) => sentence.length > 0);

  return rewritten.join(' ');
}

/**
 * Extractive summary: keeps the sentences that carry the most of the passage's
 * frequent words, in their original order.
 */
export function summariseText(text: string, maxSentences = 3): string {
  const sentences = splitSentences(text);
  if (sentences.length <= maxSentences) return sentences.join(' ');

  const frequency = new Map<string, number>();
  for (const word of splitWords(text)) {
    const key = word.toLowerCase();
    if (key.length < 4) continue;
    frequency.set(key, (frequency.get(key) ?? 0) + 1);
  }

  const scored = sentences.map((sentence, index) => {
    const words = splitWords(sentence);
    const score = words.reduce((sum, word) => sum + (frequency.get(word.toLowerCase()) ?? 0), 0);
    return { index, sentence, score: words.length === 0 ? 0 : score / Math.sqrt(words.length) };
  });

  return scored
    .slice()
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.index - b.index)
    .map((entry) => entry.sentence)
    .join(' ');
}

/** Explains a word using the passage it appears in, plus its syllables. */
export function explainWord(target: string, passage: string): string {
  const clean = target.trim().replace(/[^\p{L}\p{N}'-]/gu, '');
  const plain = PLAIN_WORDS[clean.toLowerCase()];
  const syllables = splitWordIntoSyllables(clean).join('‐');

  const context = splitSentences(passage).find((sentence) =>
    sentence.toLowerCase().includes(clean.toLowerCase()),
  );

  const parts: string[] = [];
  if (plain) parts.push(`"${clean}" means about the same as "${plain}".`);
  else parts.push(`"${clean}" is used here as it is written.`);

  if (syllables !== clean) parts.push(`Say it in parts: ${syllables}.`);
  if (context) parts.push(`In this passage: "${context.trim()}"`);

  return parts.join(' ');
}

export interface PassageAnswer {
  answer: string;
  groundedInPassage: boolean;
}

/**
 * Answers from the passage only.
 *
 * When nothing in the text overlaps the question, it says so rather than
 * inventing something — section 4.15 of the brief requires unsupported
 * questions to be handled responsibly, and an extractive answerer can do that
 * honestly in a way a generative one cannot.
 */
export function answerFromPassage(question: string, passage: string): PassageAnswer {
  const stopWords = new Set([
    'what',
    'which',
    'who',
    'whom',
    'whose',
    'when',
    'where',
    'why',
    'how',
    'is',
    'are',
    'was',
    'were',
    'the',
    'a',
    'an',
    'of',
    'in',
    'on',
    'to',
    'for',
    'and',
    'or',
    'does',
    'do',
    'did',
    'this',
    'that',
    'it',
    'its',
  ]);

  const keywords = splitWords(question)
    .map((word) => word.toLowerCase())
    .filter((word) => word.length > 2 && !stopWords.has(word));

  const sentences = splitSentences(passage);
  if (keywords.length === 0 || sentences.length === 0) {
    return {
      answer:
        'I could not find an answer to that in this passage. Try asking about something it mentions.',
      groundedInPassage: false,
    };
  }

  let best = { sentence: '', overlap: 0 };
  for (const sentence of sentences) {
    const words = new Set(splitWords(sentence).map((word) => word.toLowerCase()));
    const overlap = keywords.filter((keyword) => words.has(keyword)).length;
    if (overlap > best.overlap) best = { sentence, overlap };
  }

  // At least half the question's content words have to appear, or the match is
  // coincidence rather than an answer.
  if (best.overlap === 0 || best.overlap < Math.ceil(keywords.length / 2)) {
    return {
      answer: 'This passage does not say. Nothing in it covers that question.',
      groundedInPassage: false,
    };
  }

  return { answer: best.sentence.trim(), groundedInPassage: true };
}

/** Grade levels before and after, which is the measured claim (E1). */
export function simplificationResult(original: string, maxWordsPerSentence?: number) {
  const simplifiedText = simplifyText(
    original,
    maxWordsPerSentence === undefined ? {} : { maxWordsPerSentence },
  );

  return {
    simplifiedText,
    originalReadability: scoreReadability(original),
    simplifiedReadability: scoreReadability(simplifiedText),
  };
}
