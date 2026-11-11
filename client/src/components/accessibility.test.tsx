// @vitest-environment jsdom
import { render } from '@testing-library/react';
import axe from 'axe-core';
import { describe, expect, it } from 'vitest';
import { paragraphRanges, type Annotation } from '@neuroread/shared';
import { ReaderText } from './ReaderText.js';

/**
 * Structural accessibility checks, run on every push.
 *
 * jsdom has no layout engine, so the rules that need geometry — colour
 * contrast, target size, focus order against a real viewport — cannot run
 * here. Those live in the Playwright audit (`npm run test:a11y`), which needs
 * a browser. Contrast is separately pinned by the unit tests on the shipped
 * themes in shared/src/color.
 *
 * What this does catch is the family that has actually bitten this project:
 * controls without an accessible name, interactive handlers on elements the
 * keyboard cannot reach, and invalid ARIA. Three of those shipped and were
 * caught only by review.
 */

const STRUCTURAL_RULES = {
  runOnly: {
    type: 'tag' as const,
    values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
  },
  rules: {
    // Needs layout, which jsdom does not provide. Covered in the browser run.
    'color-contrast': { enabled: false },
    'target-size': { enabled: false },
  },
};

async function violationsIn(container: HTMLElement) {
  const results = await axe.run(container, STRUCTURAL_RULES);

  return results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.length,
  }));
}

const PASSAGE = `Water moves around the Earth in a cycle that never stops. The sun heats the sea.

Higher up the air is colder, and the vapour gathers into clouds.`;

const paragraphs = paragraphRanges(PASSAGE);

describe('the reading surface', () => {
  it('has no structural violations as plain text', async () => {
    const { container } = render(
      <ReaderText
        paragraphs={paragraphs}
        activeSentence={null}
        activeWord={null}
        syllableSplit={false}
        fixationBold={false}
      />,
    );

    expect(await violationsIn(container)).toEqual([]);
  });

  it('has none with every reading helper switched on', async () => {
    const { container } = render(
      <ReaderText
        paragraphs={paragraphs}
        activeSentence={0}
        activeWord={2}
        syllableSplit
        fixationBold
      />,
    );

    expect(await violationsIn(container)).toEqual([]);
  });

  it('has none when words are tappable, which turns them into buttons', async () => {
    // Several thousand buttons is the risky case: each one needs a name, and
    // none of them may become a tab stop.
    const { container } = render(
      <ReaderText
        paragraphs={paragraphs}
        activeSentence={null}
        activeWord={null}
        syllableSplit={false}
        fixationBold={false}
        onWordClick={() => undefined}
      />,
    );

    expect(await violationsIn(container)).toEqual([]);
  });

  it('gives every tappable word an accessible name', async () => {
    const { container } = render(
      <ReaderText
        paragraphs={paragraphs}
        activeSentence={null}
        activeWord={null}
        syllableSplit={false}
        fixationBold={false}
        onWordClick={() => undefined}
      />,
    );

    const buttons = container.querySelectorAll('button');
    expect(buttons.length).toBeGreaterThan(0);

    for (const button of buttons) {
      expect(button.getAttribute('aria-label')?.length ?? 0).toBeGreaterThan(0);
    }
  });

  it('keeps word buttons out of the tab order', async () => {
    // Tabbing through two thousand words to reach the controls below would
    // make the keyboard unusable, which is worse than not having them focusable.
    const { container } = render(
      <ReaderText
        paragraphs={paragraphs}
        activeSentence={null}
        activeWord={null}
        syllableSplit={false}
        fixationBold={false}
        onWordClick={() => undefined}
      />,
    );

    for (const button of container.querySelectorAll('button')) {
      expect(button.getAttribute('tabindex')).toBe('-1');
    }
  });

  it('has none with highlights drawn over the text', async () => {
    const highlights: Annotation[] = [
      {
        id: 'a1',
        documentId: 'd1',
        startOffset: 0,
        endOffset: 11,
        quotedText: 'Water moves',
        color: '#ffd166',
        note: null,
        createdAt: new Date().toISOString(),
      },
    ];

    const { container } = render(
      <ReaderText
        paragraphs={paragraphs}
        activeSentence={null}
        activeWord={null}
        syllableSplit={false}
        fixationBold={false}
        highlights={highlights}
      />,
    );

    expect(await violationsIn(container)).toEqual([]);
  });

  it('does not lose a single character of the text to markup', async () => {
    // Every word is wrapped in a span, and syllable splitting inserts
    // hyphenation points. The reader must still be able to select and copy
    // the passage as it was written.
    const { container } = render(
      <ReaderText
        paragraphs={paragraphs}
        activeSentence={null}
        activeWord={null}
        syllableSplit={false}
        fixationBold={false}
      />,
    );

    const rendered = (container.textContent ?? '').replace(/\s+/g, ' ').trim();
    const expected = PASSAGE.replace(/\s+/g, ' ').trim();

    expect(rendered).toBe(expected);
  });
});
