import { describe, expect, it } from 'vitest';
import {
  answerFromPassage,
  explainWord,
  simplificationResult,
  simplifyText,
  summariseText,
} from './simplify.js';
import { generateQuestions, editDistance, similarWords } from './questions.js';
import { scoreReadability } from '../text/readability.js';

const DENSE =
  'Notwithstanding the aforementioned considerations, the committee determined that ' +
  'implementation of the recommended accessibility modifications necessitated substantial ' +
  'additional expenditure, and the principal objective was therefore to ascertain whether ' +
  'sufficient funds were available.';

const WATER =
  'Water moves around the Earth in a cycle that never stops. The sun heats the surface of ' +
  'oceans and lakes. As the water warms it turns into vapour and rises into the air, where ' +
  'it cools and gathers into clouds. When the drops in a cloud grow heavy enough they fall ' +
  'as rain, sleet, hail or snow.';

describe('simplifyText', () => {
  it('actually lowers the measured reading grade', () => {
    const before = scoreReadability(DENSE).fleschKincaidGrade;
    const after = scoreReadability(simplifyText(DENSE)).fleschKincaidGrade;

    expect(after).toBeLessThan(before);
  });

  it('replaces academic words with everyday ones', () => {
    const simple = simplifyText(DENSE).toLowerCase();

    expect(simple).not.toContain('notwithstanding');
    expect(simple).not.toContain('expenditure');
    expect(simple).toContain('spending');
  });

  it('breaks a long sentence into shorter ones', () => {
    const long =
      'The rain fell steadily all afternoon, and the river rose above its banks before evening.';

    expect(
      simplifyText(long, { maxWordsPerSentence: 8 }).split(/[.!?]/).filter(Boolean).length,
    ).toBeGreaterThan(1);
  });

  it('keeps sentences that are already short', () => {
    const plain = 'The cat sat on the mat.';
    expect(simplifyText(plain)).toBe(plain);
  });

  it('drops a parenthetical aside', () => {
    const withAside = 'The river rose (as it does most years) above its banks.';
    expect(simplifyText(withAside)).not.toContain('(');
  });

  it('starts every sentence with a capital after splitting', () => {
    for (const sentence of simplifyText(DENSE).split(/(?<=[.!?])\s+/)) {
      if (sentence.trim().length === 0) continue;
      expect(sentence.trim()[0]).toBe(sentence.trim()[0]?.toUpperCase());
    }
  });

  it('returns nothing extra for empty input', () => {
    expect(simplifyText('')).toBe('');
  });

  it('leaves a subject term that the sentence is defining', () => {
    // Replacing the word being taught removes the fact the sentence carries.
    const defining = 'This part of the cycle is called evaporation.';
    expect(simplifyText(defining)).toContain('evaporation');
  });

  it('does not paraphrase subject vocabulary away', () => {
    const science = 'The vapour cools and the precipitation falls as rain or snow.';
    const simple = simplifyText(science);

    expect(simple).toContain('vapour');
    expect(simple).toContain('precipitation');
  });

  it('does not split a clause that would leave a fragment behind', () => {
    // The tail here shares the subject, so cutting at ", and " would produce
    // "Rises into the air." with nothing doing the rising.
    const shared = 'As the water warms it turns into vapour, and rises into the air slowly.';
    const simple = simplifyText(shared, { maxWordsPerSentence: 6 });

    expect(simple).not.toMatch(/(^|\. )Rises/);
  });

  it('gives a relative clause a subject when it becomes its own sentence', () => {
    // Cutting ", which " without replacing the pronoun leaves "Is water...".
    const relative =
      'As the water warms it turns into vapour, which is water in the form of a gas.';
    const simple = simplifyText(relative, { maxWordsPerSentence: 8 });

    expect(simple).not.toMatch(/(^|\. )Is /);
    expect(simple).toContain('It is water');
  });

  it('never produces a sentence starting with a bare verb', () => {
    const passages = [
      'As the water warms it turns into vapour, and rises into the air slowly.',
      'The committee met on Monday, which was earlier than usual for them.',
      'The river rose above its banks, because the rain had fallen all week.',
    ];

    for (const passage of passages) {
      for (const sentence of simplifyText(passage, { maxWordsPerSentence: 6 }).split(
        /(?<=[.!?])\s+/,
      )) {
        expect(sentence.trim()).not.toMatch(
          /^(Is|Are|Was|Were|Rises|Fell|Rose|Turns|Makes)(?=\s|$)/,
        );
      }
    }
  });

  it('still splits where the second half can stand on its own', () => {
    const standalone =
      'The rain fell steadily all afternoon, and the river rose above its banks before evening.';
    const simple = simplifyText(standalone, { maxWordsPerSentence: 8 });

    expect(simple.split(/[.!?]/).filter((part) => part.trim().length > 0).length).toBeGreaterThan(
      1,
    );
  });
});

describe('simplificationResult', () => {
  it('reports both readings, which is the claim the report quotes', () => {
    const result = simplificationResult(DENSE);

    expect(result.simplifiedReadability.fleschKincaidGrade).toBeLessThan(
      result.originalReadability.fleschKincaidGrade,
    );
    expect(result.simplifiedText.length).toBeGreaterThan(0);
  });
});

describe('summariseText', () => {
  it('returns at most the requested number of sentences', () => {
    const summary = summariseText(WATER, 2);
    expect(summary.split(/(?<=[.!?])\s+/).filter(Boolean).length).toBeLessThanOrEqual(2);
  });

  it('keeps the original order of whatever it picks', () => {
    const summary = summariseText(WATER, 2);
    const sentences = WATER.split(/(?<=[.!?])\s+/);
    const positions = summary
      .split(/(?<=[.!?])\s+/)
      .map((part) => sentences.findIndex((s) => s.trim() === part.trim()));

    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('returns the passage unchanged when it is already short enough', () => {
    const short = 'One sentence only.';
    expect(summariseText(short, 3)).toBe(short);
  });

  it('only ever uses sentences from the passage', () => {
    for (const sentence of summariseText(WATER, 3).split(/(?<=[.!?])\s+/)) {
      expect(WATER).toContain(sentence.trim());
    }
  });
});

describe('explainWord', () => {
  it('gives a plain-word meaning when it has one', () => {
    expect(explainWord('expenditure', DENSE)).toContain('spending');
  });

  it('shows how to say a long word in parts', () => {
    expect(explainWord('evaporation', WATER)).toContain('‐');
  });

  it('quotes the sentence the word appears in', () => {
    expect(explainWord('clouds', WATER)).toContain('In this passage');
  });

  it('copes with a word that is not in the passage', () => {
    expect(() => explainWord('platypus', WATER)).not.toThrow();
  });
});

describe('answerFromPassage', () => {
  it('answers with a sentence from the passage', () => {
    const result = answerFromPassage('What happens when the water warms?', WATER);

    expect(result.groundedInPassage).toBe(true);
    expect(WATER).toContain(result.answer);
  });

  it('says it does not know rather than inventing an answer', () => {
    const result = answerFromPassage('Who won the 1996 cricket world cup?', WATER);

    expect(result.groundedInPassage).toBe(false);
    expect(result.answer.toLowerCase()).toMatch(/does not say|could not find/);
  });

  it('is not fooled by a question made only of common words', () => {
    expect(answerFromPassage('What is it?', WATER).groundedInPassage).toBe(false);
  });
});

describe('generateQuestions', () => {
  it('builds questions with a gap and four options', () => {
    const questions = generateQuestions(WATER, 3);

    expect(questions.length).toBeGreaterThan(0);
    for (const question of questions) {
      expect(question.prompt).toContain('…');
      expect(question.options).toHaveLength(4);
      expect(question.correctIndex).toBeGreaterThanOrEqual(0);
      expect(question.options[question.correctIndex]).toBeDefined();
    }
  });

  it('draws every option from the passage itself, so distractors are plausible', () => {
    for (const question of generateQuestions(WATER, 3)) {
      for (const option of question.options) {
        expect(WATER.toLowerCase()).toContain(option);
      }
    }
  });

  it('is deterministic, so a cached question still matches', () => {
    expect(generateQuestions(WATER, 3)).toEqual(generateQuestions(WATER, 3));
  });

  it('never repeats the same answer twice', () => {
    const questions = generateQuestions(WATER, 5);
    const answers = questions.map((q) => q.options[q.correctIndex]);

    expect(new Set(answers).size).toBe(answers.length);
  });

  it('returns nothing rather than nonsense for a passage that is too short', () => {
    expect(generateQuestions('Too short.', 3)).toEqual([]);
  });
});

describe('similarWords', () => {
  it('picks words that could be confused with the target', () => {
    const pool = ['through', 'thorough', 'thought', 'throughout', 'elephant'];
    const similar = similarWords('through', pool, 3);

    expect(similar).not.toContain('through');
    expect(similar).not.toContain('elephant');
    expect(similar.length).toBeGreaterThan(0);
  });
});

describe('editDistance', () => {
  it('counts single-character edits', () => {
    expect(editDistance('cat', 'cat')).toBe(0);
    expect(editDistance('cat', 'bat')).toBe(1);
    expect(editDistance('cat', 'cart')).toBe(1);
    expect(editDistance('', 'abc')).toBe(3);
  });
});
