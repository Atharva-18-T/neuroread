/**
 * E4 — syllable splitting (plan section 9.5).
 *
 * Renders long words broken where a reader would say them: `ac-ces-si-bil-i-ty`.
 * Decoding support is among the better-evidenced reading aids, and it is the
 * most visible of the Tier 1 enhancements.
 *
 * This is a rule-based splitter rather than Liang's hyphenation algorithm. It
 * needs no dictionary and no dependency, which keeps it available offline and
 * keeps `shared` free of anything but zod. It is approximate by nature — the
 * report should say so, and should note that a pattern-based hyphenator is the
 * obvious improvement if accuracy ever matters more than weight.
 *
 * The stored text is never modified: splitting happens at render time only.
 */

const VOWELS = 'aeiouy';

function isVowel(character: string | undefined, atStart = false): boolean {
  if (!character) return false;
  // Leading "y" is a consonant: "yellow" starts with a consonant sound.
  if (atStart && character === 'y') return false;
  return VOWELS.includes(character);
}

/** Vowel groups, as [start, endExclusive] pairs. */
function vowelGroups(word: string): Array<[number, number]> {
  const groups: Array<[number, number]> = [];
  let start = -1;

  for (let i = 0; i <= word.length; i += 1) {
    const vowel = isVowel(word[i], i === 0);

    if (vowel && start === -1) start = i;
    else if (!vowel && start !== -1) {
      groups.push([start, i]);
      start = -1;
    }
  }

  return groups;
}

/**
 * Splits one word into syllable-ish pieces.
 *
 * The rules between two vowel groups, which is where English mostly breaks:
 *   no consonants between  → split between the groups (di-et)
 *   one consonant          → split before it (wa-ter)
 *   two or more            → split after the first (but-ton, sim-ple)
 *
 * A trailing silent "e" is not given a syllable of its own, and no piece is
 * ever left without a vowel.
 */
export function splitWordIntoSyllables(word: string): string[] {
  if (word.length <= 3) return [word];
  if (!/[a-z]/i.test(word)) return [word];

  const lower = word.toLowerCase();
  const groups = vowelGroups(lower);
  if (groups.length <= 1) return [word];

  const breaks: number[] = [];

  for (let g = 0; g < groups.length - 1; g += 1) {
    const endOfThis = groups[g]![1];
    const startOfNext = groups[g + 1]![0];
    const consonants = startOfNext - endOfThis;

    // A silent final "e" belongs to the piece before it: "sim-ple", not "sim-pl-e".
    const isFinalSilentE =
      g === groups.length - 2 &&
      startOfNext === lower.length - 1 &&
      lower[startOfNext] === 'e' &&
      consonants > 0;
    if (isFinalSilentE) continue;

    if (consonants === 0) breaks.push(startOfNext);
    else if (consonants === 1) breaks.push(startOfNext - 1);
    else breaks.push(endOfThis + 1);
  }

  // The "consonant + le" ending is its own syllable: sim-ple, ta-ble, lit-tle.
  // The silent-e rule above suppresses the break for these, so it is restored
  // here rather than complicating the main loop.
  if (lower.length > 4 && /[^aeiouy]le$/.test(lower)) {
    const index = lower.length - 3;
    if (!breaks.includes(index)) {
      breaks.push(index);
      breaks.sort((a, b) => a - b);
    }
  }

  if (breaks.length === 0) return [word];

  const pieces: string[] = [];
  let previous = 0;
  for (const index of breaks) {
    if (index > previous && index < word.length) {
      pieces.push(word.slice(previous, index));
      previous = index;
    }
  }
  pieces.push(word.slice(previous));

  // Never emit a piece with no vowel in it — merge it into its neighbour.
  const merged: string[] = [];
  for (const piece of pieces) {
    if (merged.length > 0 && !/[aeiouy]/i.test(piece)) {
      merged[merged.length - 1] += piece;
    } else {
      merged.push(piece);
    }
  }

  return merged.filter((piece) => piece.length > 0);
}

/** Joined with a hyphenation point, which is what the reader sees. */
export const SYLLABLE_SEPARATOR = '‐';

export function hyphenateWord(word: string, separator = SYLLABLE_SEPARATOR): string {
  return splitWordIntoSyllables(word).join(separator);
}

/** Applies splitting across a passage, leaving punctuation and spacing intact. */
export function hyphenateText(
  text: string,
  { minLength = 6, separator = SYLLABLE_SEPARATOR } = {},
): string {
  return text.replace(/\p{L}+/gu, (word) =>
    word.length >= minLength ? hyphenateWord(word, separator) : word,
  );
}
