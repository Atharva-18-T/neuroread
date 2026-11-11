# Features, and where each one lives

A map from the requested feature list to the code that implements it. Useful
for a walkthrough, and for checking nothing is claimed that is not there.

| #   | Feature                        | Status | Where it lives                                                                                                                                 |
| --- | ------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Word-by-word highlighting      | Built  | [`client/src/lib/speech.ts`](../client/src/lib/speech.ts), [`ReaderText.tsx`](../client/src/components/ReaderText.tsx)                         |
| 2   | Dyslexia-friendly reading mode | Built  | [`tokens.css`](../client/src/styles/tokens.css), [`ReadingSettingsPage.tsx`](../client/src/pages/ReadingSettingsPage.tsx)                      |
| 3   | Reading ruler / focus mode     | Built  | [`ReadingRuler.tsx`](../client/src/components/ReadingRuler.tsx)                                                                                |
| 4   | AI text simplification         | Built  | [`shared/src/ai/simplify.ts`](../shared/src/ai/simplify.ts), [`routes/ai.ts`](../server/src/routes/ai.ts)                                      |
| 5   | PDF and document upload        | Built  | [`client/src/lib/extract.ts`](../client/src/lib/extract.ts)                                                                                    |
| 6   | OCR (image to text)            | Built  | [`extract.ts`](../client/src/lib/extract.ts), [`ocr-correction.ts`](../shared/src/text/ocr-correction.ts)                                      |
| 7   | AI reading assistant           | Built  | [`AssistantPanel.tsx`](../client/src/components/AssistantPanel.tsx)                                                                            |
| 8   | Vocabulary assistant           | Built  | word tap in [`ReaderText.tsx`](../client/src/components/ReaderText.tsx) → `/api/ai/explain`                                                    |
| 9   | AI paragraph summarizer        | Built  | `summariseText` in [`simplify.ts`](../shared/src/ai/simplify.ts)                                                                               |
| 10  | Spelling practice              | Built  | [`shared/src/practice/spelling.ts`](../shared/src/practice/spelling.ts), [`PracticeSession.tsx`](../client/src/components/PracticeSession.tsx) |
| 11  | Reading comprehension quiz     | Built  | [`shared/src/ai/questions.ts`](../shared/src/ai/questions.ts)                                                                                  |
| 12  | Reading analytics and progress | Built  | [`routes/analytics.ts`](../server/src/routes/analytics.ts), [`ProgressPage.tsx`](../client/src/pages/ProgressPage.tsx)                         |
| 13  | Rewards, badges, daily goals   | Built  | [`shared/src/practice/rewards.ts`](../shared/src/practice/rewards.ts), [`RewardsPanel.tsx`](../client/src/components/RewardsPanel.tsx)         |

## Notes on the ones that are easy to overstate

**Word-by-word highlighting (1)** depends on the speech engine reporting word
boundaries, which not every voice does. Where the voice does not, the reader
gets sentence highlighting and the interface says so rather than silently
doing less than it promised. Sentence highlighting works everywhere.

**AI simplification (4), the assistant (7), the summarizer (9) and the quiz
(11)** all run through one provider interface with two implementations. The
default is a built-in one that runs on the server and sends nothing anywhere —
it genuinely rewrites the text, and the grade-level drop shown to the reader
is measured on the result, not asserted. A hosted model can be configured
instead with one environment variable.

**OCR (6)** runs in the browser, as does PDF and Word extraction, so the file
itself is never uploaded. Recognised text goes through a correction pass that
fixes the confident cases and flags the rest for the reader to check.

**Spelling practice (10)** marks letter by letter rather than right or wrong.
A reader who gets seven letters of eight is told they were close and which
letter to look at, and the word returns sooner rather than resetting their
progress.

**Rewards (13)** are deliberately gentle. The daily goal is set by the reader,
a missed day costs nothing, no badge is phrased as a judgement, and nothing is
compared with anyone else. Badges are derived from activity on the way out
rather than stored, so one cannot drift out of step with what actually
happened.

## Highlights and notes

Added after the feature audit found `/api/annotations` declared in the shared
API map and written up in the API contract while no router existed — anything
calling it got a 404. Select a passage in the reader and choose **Highlight**;
saved highlights are drawn behind the words on the next open.

## Accessibility: what is checked, and how

Two layers, because neither covers the other.

`npm test` runs axe against the reading surface in jsdom on every push. jsdom
has no layout engine, so this catches the structural family — controls with no
accessible name, handlers the keyboard cannot reach, invalid ARIA — which is
the family that has actually bitten this project. Colour contrast is pinned
separately by unit tests against the shipped themes.

`npm run test:a11y` runs the full audit in a real browser across every page,
in light and dark, plus keyboard checks. It needs the application running and
a browser Playwright can launch, so it is not part of `npm test`.

## What is deliberately not here

Nothing that would amount to assessing or labelling the reader. No dyslexia
screening, no reading-age verdict, no comparison with other users, no score
presented as a measure of ability. Section 11 of the brief rules it out and so
does basic professional care: this is an accessibility tool, and inferring a
clinical condition from app telemetry is neither validated nor ours to do.

Also out of scope for this version: teacher and parent sharing, multilingual
text and speech, downloadable audio, and native mobile apps. They are listed
as future scope in the project plan.
