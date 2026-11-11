# NeuroRead AI — Full Project Plan

**Project owner:** Atharva Keshavrao Thalange
**Category:** Final-year B.Tech (CSE) major project
**Implements spec:** `../NeuroRead_AI_Client_Project_Brief_for_Developer.docx` (brief v1.0, 11 Nov 2026)
**Plan version:** 1.0 · 11 November 2026

---

## 0. How to read this document

The brief says *what* NeuroRead AI must do. This plan says *what we are building, in what order, with which names*, and adds the enhancements that turn a competent college submission into a distinctive one.

| Section | Answers |
|---|---|
| 1–2 | What the product is, and what we add beyond the brief |
| 3–4 | Final v1 scope and the page/screen map |
| 5–8 | Architecture, stack, database, API |
| 9 | The algorithms that carry the project's novelty |
| 10–12 | Accessibility, milestones, testing |
| 13 | Mapping from code to the college report |
| 14–16 | Risks, open decisions, definition of done |

**Two facts are still missing** and every date below is relative until they arrive: the **submission deadline**, and whether a **synopsis/SRS has already been filed** with the college. If a synopsis exists, it overrides this plan wherever the two disagree, because examiners compare the demo against the synopsis.

---

## 1. Project summary

NeuroRead AI is a responsive web application that makes digital reading more accessible for people with dyslexia and other reading difficulties. A user brings in text — pasted, uploaded as a PDF/DOCX, or photographed and OCR'd — then reads it in a fully customizable reader that can speak the text aloud with synchronized highlighting, simplify difficult passages, answer questions about them, and turn them into practice exercises. The app tracks the user's own reading activity and shows it back as progress.

It is an **educational accessibility product, not a clinical one**. It does not diagnose, treat or claim to detect dyslexia, and it never labels a user based on their scores. This constraint is absolute and shapes the copy on every screen.

---

## 2. Enhancements beyond the brief

The brief is a solid, conventional spec. Implemented exactly as written, it produces a good project. The gap between "good" and "distinctive" at a viva is **measurable results** — examiners reward a project that can state a number it improved. Most of the enhancements below exist to produce such numbers at near-zero extra cost.

### Tier 1 — build these (high marks, low cost, zero recurring spend)

**E1. Readability scoring, before and after simplification.**
Compute Flesch Reading Ease and Flesch–Kincaid Grade Level on every imported document, and again on every AI-simplified version. Show both to the user as a plain badge ("Grade 11 → Grade 6"). This is the single highest-value addition: it converts "the AI simplifies text" from an unverifiable claim into a measured outcome, and it fills the results chapter with a real table. Pure function, client-side, no dependency, no cost.

**E2. Adaptive practice with spaced repetition (SM-2).**
Words and exercises the user gets wrong resurface on a computed schedule instead of at random. This puts a real, citable algorithm at the centre of the practice module — exactly the kind of methodology content a report chapter needs — and it genuinely improves the product. One table and one pure scheduling function.

**E3. AI-generated comprehension questions.**
The brief requires a practice module with comprehension questions but never says who writes them. Generating them from the user's own document solves that scoping hole, makes practice relevant to what the user is actually reading, and demonstrates a second, non-obvious use of the LLM beyond simplification. Generated questions are cached in the database so the demo never depends on a live API call.

**E4. Syllable splitting.**
Toggle that renders long words hyphenated at syllable boundaries (`ac-ces-si-bil-i-ty`) using Liang's hyphenation algorithm. Decoding support is one of the better-evidenced reading aids, it is visually obvious in a demo, and the library (`hypher` + `hyphenation.en-us`) is free and works offline.

**E5. Contrast-aware theme picker.**
When the user tunes foreground and background colours, display the live WCAG contrast ratio and a pass/fail badge. Cheap, and it demonstrates genuine accessibility understanding rather than an accessibility claim — which is worth defending in a viva for a product aimed at readers with disabilities.

**E6. Offline-first PWA.**
Service worker plus a manifest, so the app installs to a phone home screen and the reader, saved documents, preferences, speech and practice all work with no network. Two payoffs: a real accessibility benefit for students on poor connections, and a demo that cannot be killed by college Wi-Fi.

**E7. Side-by-side original/simplified comparison with change highlighting.**
The brief requires the original text stay available. A diff view is a better execution of the same requirement and costs little.

**E8. Word-tap help.**
Tap any word to hear it pronounced, see it split into syllables, and get a short definition. Combines the TTS and syllable work already built, with a free dictionary source.

### Tier 2 — build if the schedule holds

| ID | Enhancement | Why it earns its place |
|---|---|---|
| E9 | OCR post-correction pass with word-error-rate measurement | Second hard metric for the results chapter: WER before vs after correction on a fixed test set of scanned images |
| E10 | Voice commands via Web Speech Recognition ("read next paragraph", "simplify this") | Browser-native, free, demos memorably, reinforces the accessibility theme |
| E11 | Part-of-speech colour coding (client-side tagger) | Visually striking, aids grammar comprehension, no server cost |
| E12 | Fixation bolding (bionic-style first-letters bold) | Trivial to build; must be presented honestly as mixed-evidence, which is itself a good viva answer |
| E13 | Adjustable colour tint overlay on the reading ruler | Extends §4.12; present honestly — the evidence for coloured overlays is contested |
| E14 | Bookmarks and highlight notes | Fills out the Library module and makes saved documents feel owned |
| E15 | Streaks and badges on practice | Cheap engagement; fits the practice module naturally |
| E16 | Export simplified text to PDF | One library call; gives the user something to take away |

### Tier 3 — explicitly deferred (name these as "future scope" in the report)

Teacher/parent sharing with consent flows · multilingual text, speech and OCR · downloadable audio of a document · native mobile apps · LMS/institutional integration · any validated external screening instrument.

Deferring these deliberately, and saying so in the report's future-scope section, reads as judgement. Leaving them half-built reads as incompleteness.

### What we deliberately will **not** add

No eye tracking, no webcam reading analysis, no "dyslexia detection" score, no claim that the app identifies a reading disorder. These would be the most impressive-sounding additions and they are forbidden by §11 of the brief and by basic professional ethics. If an examiner asks why not, the answer is: the product is an accessibility tool, and inferring a clinical condition from app telemetry is neither validated nor ours to do.

---

## 3. Final v1 scope

All 20 modules from §4 of the brief are in scope. For an academic submission **breadth beats depth**: examiners check the demo against the promised feature list, so a missing module reads as incomplete while a thin-but-working one passes. Depth is therefore concentrated in the three modules that get demonstrated live.

| Depth | Modules |
|---|---|
| **Deep** (polished, demoed live) | Reading mode + customization (4.5, 4.11, 4.12), TTS + highlighting (4.6, 4.7), AI simplification + assistant (4.10, 4.15) |
| **Solid** (complete, tested, not the showpiece) | Auth (4.3), dashboard (4.4), upload + extraction (4.8), OCR (4.9), practice (4.14), analytics (4.13), database (4.16), APIs (4.18) |
| **Sufficient** (correct and presentable, minimal flourish) | Landing (4.2), responsive pass (4.17), demo data (4.19), deployment (4.20), design system (4.1) |

---

## 4. Page / screen map

The brief's workflows resolve to the following routes. This clears a 10–12 page requirement with margin. All of them are drawn at wireframe fidelity — see [WIREFRAMES.md](WIREFRAMES.md).

| # | Route | Page | Auth | Notes |
|---|---|---|---|---|
| 1 | `/` | Landing | public | Value proposition, how-it-works, CTAs |
| 2 | `/demo` | Demo entry | public | Sample passages, reader with no account |
| 3 | `/signup` | Registration | public | |
| 4 | `/login` | Sign in | public | |
| 5 | `/forgot-password` | Password recovery request | public | Token-based; email optional per §15 |
| 6 | `/reset-password` | Set new password | token | |
| 7 | `/dashboard` | Dashboard | private | Continue reading, recents, practice summary, empty states |
| 8 | `/reader/:documentId` | **Reader** | private | Core screen: text, TTS controls, ruler, selection toolbar, assistant panel |
| 9 | `/library` | Document library | private | List, search, sort, delete, readability badges |
| 10 | `/import` | Import content | private | Paste · upload PDF/DOCX/TXT · image for OCR |
| 11 | `/import/review/:jobId` | Extraction review | private | Editable extracted text, confidence warnings, confirm/discard |
| 12 | `/practice` | Practice hub | private | Exercise types, due-today count from the SRS scheduler, streak |
| 13 | `/practice/session/:sessionId` | Exercise player | private | One exercise at a time, immediate feedback |
| 14 | `/progress` | Progress & analytics | private | Time read, documents, sessions, WPM trend, practice accuracy, empty state |
| 15 | `/settings/reading` | Reader preferences | private | Font, size, spacing, width, theme, colours with contrast ratio, speech, ruler, toggles |
| 16 | `/settings/account` | Account & privacy | private | Profile, password change, data export, delete account |
| 17 | `/about` | About, privacy & accessibility | public | Non-clinical statement, AI/OCR data handling disclosure, a11y statement |
| 18 | `*` | Not found / error | public | |

**18 routes, 16 excluding the two error/token pages.** An `/admin` route is deferred pending the §3 decision.

---

## 5. Architecture

A single deployable monolith. Deliberately boring: the student has to defend this code in a viva, so every clever abstraction is a liability.

```
Browser (React + TypeScript SPA, PWA shell)
  ├── Reader engine        text layout, ruler, selection, syllables, fixation bold
  ├── Speech controller    Web Speech API, sentence-chunked utterances, highlight sync
  ├── OCR worker           Tesseract.js in a Web Worker (documents never leave the device)
  ├── PDF/DOCX extractor   pdf.js / mammoth, client-side
  └── API client           fetch + httpOnly session cookie
        │
        ▼  same origin
Express server (TypeScript)
  ├── Routes + validation (zod)          ├── Auth (session cookie + session table)
  ├── Authorization (ownership guard)    ├── Rate limiter (AI/OCR endpoints)
  ├── AI provider adapter  ──────────────┴─► configured LLM provider  OR  mock provider
  ├── Analytics aggregation                 (env-selected; key stays server-side)
  └── Prisma ──► PostgreSQL
  Static: serves the built frontend in production (single origin)
```

**Three decisions worth stating:**

1. **Extraction and OCR run in the browser.** Documents never reach our server, which satisfies §11's privacy requirements by construction, removes server CPU cost, and means the heaviest feature cannot fail from a free-tier timeout. Trade-off: a one-time ~10 MB download for the OCR engine and language data, cached by the service worker.
2. **The server serves the frontend in production.** One origin eliminates CORS configuration and `SameSite=None` cookie problems entirely — a class of bug that reliably eats a week.
3. **The AI provider is an adapter with two implementations**, real and mock, chosen by environment variable. The mock is not a development stub; it is the primary demo path (see §14 risks).

---

## 6. Technology stack

Following the brief's §7 baseline, with three justified deviations.

| Layer | Choice | Deviation from brief? |
|---|---|---|
| Frontend | React 18 + TypeScript + Vite | As suggested |
| Styling | Tailwind CSS + Radix UI primitives | As suggested (Radix for accessible dialogs/menus) |
| State | TanStack Query (server state) + Zustand (reader settings) | Unspecified in brief |
| Backend | Node.js + Express + TypeScript | As suggested |
| Validation | zod, schemas shared between client and server | Unspecified |
| ORM | Prisma | As suggested |
| Database | **PostgreSQL** (Neon or Supabase free tier) | **Deviation** — see below |
| Auth | **httpOnly session cookie + `Session` table**, scrypt password hashing | **Deviation** — see below |
| Serving | **Express serves the Vite build in production** | **Deviation** — see below |
| TTS | Web Speech API, sentence-chunked, adapter seam for cloud TTS | As suggested |
| PDF / DOCX | pdf.js / mammoth, client-side | As suggested |
| OCR | Tesseract.js in a Web Worker | As suggested |
| AI | Provider-agnostic server adapter; free-tier provider + mock | As suggested |
| Testing | Vitest, Supertest, Playwright, axe-core | As suggested |
| Hosting | Free tier (Render/Fly/Railway) + Neon Postgres | As suggested |

**Deviation 1 — PostgreSQL instead of SQLite.** §13 requires a live URL, and free hosts have ephemeral filesystems: the SQLite file is wiped on every redeploy, taking the demo account and all saved data with it. This is the most likely cause of a "it worked on my laptop" failure the night before a viva. Neon's free tier removes the risk at zero cost. Prisma makes the switch a one-line change, so local development can still use SQLite if preferred.

**Deviation 2 — session cookies, not hand-rolled JWT.** The brief permits either. A server-side session table gives instant logout, trivially inspectable state during a demo, and no refresh-token logic to get subtly wrong.

Password hashing uses node's built-in `scrypt` rather than argon2id, decided during M1: argon2 bindings need a native build toolchain, which is a common install failure on Windows, and a dependency that will not install on the project owner's laptop is a worse outcome than the difference between two memory-hard functions that are both on OWASP's recommended list. The cost parameters travel inside the stored hash, so they can be raised later without invalidating existing passwords.

**Deviation 3 — single origin in production.** Reasoning in §5.

**Recurring cost: ₹0.** Every service listed has a free tier sufficient for this project. Fonts are open-licensed (OpenDyslexic, Lexend, Atkinson Hyperlegible — all free), so §14's paid-font escalation never arises.

---

## 7. Database schema

Sixteen models. This is the basis of the ER diagram required by §9 of the brief and by the report's design chapter; the implemented version lives in `server/prisma/schema.prisma` and is drawn out in [ERD.md](ERD.md).

| Model | Key fields |
|---|---|
| `User` | id, name, email ᵘ, passwordHash, emailVerifiedAt?, createdAt, updatedAt, deletedAt? |
| `Session` | id, userId, tokenHash ᵘ, expiresAt, userAgent, createdAt |
| `PasswordResetToken` | id, userId, tokenHash ᵘ, expiresAt, usedAt, createdAt — added in M1; the `/reset-password` route needs a single-use token store, and keeping it out of `Session` means revoking a reset never touches a live login |
| `UserPreference` | userId ᵘ, fontFamily, fontSizePx, lineHeight, letterSpacingEm, wordSpacingEm, paragraphSpacingPx, textWidthCh, theme, fgColor, bgColor, rulerEnabled, rulerHeightPx, rulerOpacity, rulerTint, syllableSplit, fixationBold, posColoring, speechRate, speechPitch, speechVoiceUri, highlightMode, updatedAt |
| `Document` | id, userId, title, sourceType, originalFilename?, mimeType?, sizeBytes?, pageCount?, status, extractedText, charCount, wordCount, fleschReadingEase, fleschKincaidGrade, language, errorMessage?, createdAt, updatedAt, deletedAt? |
| `DocumentVersion` | id, documentId, kind (`ORIGINAL`/`SIMPLIFIED`/`SUMMARY`), text, provider?, model?, fleschKincaidGrade, createdAt |
| `ReadingSession` | id, userId, documentId, startedAt, endedAt?, durationSec, wordsRead, wpm, completed |
| `ReadingProgress` | userId + documentId ᵘ, lastCharOffset, lastParagraphIndex, percentComplete, updatedAt |
| `Annotation` | id, userId, documentId, startOffset, endOffset, quotedText, color, note?, createdAt |
| `WordDifficulty` | userId + word ᵘ, easeFactor, intervalDays, repetitions, lapses, dueAt, lastResult, updatedAt |
| `PracticeExercise` | id, documentId?, type, prompt, payloadJson, correctAnswer?, difficulty, source (`SEEDED`/`AI_GENERATED`), createdAt |
| `PracticeSession` | id, userId, startedAt, endedAt?, exerciseCount, correctCount, scorePercent |
| `PracticeAttempt` | id, userId, exerciseId, practiceSessionId, response, isCorrect, timeMs, attemptedAt |
| `AssistantMessage` | id, userId, documentId?, role, content, provider?, model?, createdAt |
| `AiUsageLog` | id, userId, kind, provider, status, latencyMs, errorCode?, createdAt |
| `ShareGrant` *(deferred)* | id, ownerId, granteeEmail, scope, documentId?, expiresAt, revokedAt |

ᵘ = unique constraint. Every private model carries `userId`, and every query filters on the authenticated user — this is what §12's "private records cannot be accessed by another user" is tested against.

**Storage policy:** uploaded binaries are never stored — not in a database row (§9 forbids it) and not on disk (free-tier filesystems are ephemeral). Extraction happens in the browser and only the resulting **text** is persisted. This is simpler, cheaper and more private than the alternative, and it is a deliberate design answer worth defending in a viva.

`AiUsageLog` exists so that rate limiting, cost reporting and the report's performance metrics all read from real recorded data rather than estimates.

---

## 8. API surface

All private routes verify the session and enforce ownership. All bodies are zod-validated. AI and OCR routes are rate-limited per user.

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register` · `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` · `POST /api/auth/forgot-password` · `POST /api/auth/reset-password` |
| Preferences | `GET /api/preferences` · `PUT /api/preferences` |
| Documents | `GET /api/documents` · `POST /api/documents` · `GET /api/documents/:id` · `PATCH /api/documents/:id` · `DELETE /api/documents/:id` |
| Versions | `POST /api/documents/:id/versions` · `GET /api/documents/:id/versions` |
| AI | `POST /api/ai/simplify` · `POST /api/ai/summarize` · `POST /api/ai/explain` · `POST /api/ai/ask` · `POST /api/ai/generate-questions` |
| Reading | `POST /api/reading-sessions` · `PATCH /api/reading-sessions/:id` · `PUT /api/progress/:documentId` |
| Annotations | `GET /api/annotations` · `POST /api/annotations` · `DELETE /api/annotations/:id` |
| Practice | `GET /api/practice/due` · `POST /api/practice/sessions` · `POST /api/practice/attempts` · `GET /api/practice/exercises` |
| Analytics | `GET /api/analytics/summary` · `GET /api/analytics/timeline` |
| Ops | `GET /api/health` |

Errors use one shape: `{ error: { code, message, details? } }` — codes stable and machine-readable, messages safe to display, no stack traces or provider detail leaked.

---

## 9. Key algorithms

These carry the project's technical substance. All are pure functions, which makes them both easy to unit-test and easy to write up as methodology.

**9.1 Readability (E1).** Syllable counting by vowel-group heuristic with an exception list, then:

```
Flesch Reading Ease   = 206.835 − 1.015 × (words / sentences) − 84.6 × (syllables / words)
Flesch–Kincaid Grade  =   0.39  × (words / sentences) + 11.8  × (syllables / words) − 15.59
```

Computed on import and on every simplified version. **Report metric:** mean grade-level reduction across a fixed set of test passages.

**9.2 SM-2 spaced repetition (E2).** For a graded response `q` in 0..5:

```
if q >= 3:  interval = 1 day (rep 1) | 6 days (rep 2) | round(prev_interval × EF)
            EF' = EF + (0.1 − (5 − q) × (0.08 + (5 − q) × 0.02)),  clamped to EF >= 1.3
if q <  3:  repetitions = 0, interval = 1 day, lapses += 1
```

Drives `WordDifficulty.dueAt` and the practice hub's "due today" count.

**9.3 Sentence segmentation and speech chunking.** `Intl.Segmenter` where available, else a regex with an abbreviation exception list. One utterance is queued per sentence rather than one for the whole document — this is what makes sentence-level highlighting reliable on every browser, and it also makes pause/resume responsive.

**9.4 Highlight synchronization.** Word level where `onboundary` fires: map the event's `charIndex` back to a token offset in the source text. Sentence level otherwise. The mode is detected at runtime per voice, not assumed per browser, and surfaced to the user as an honest indicator.

**9.5 Hyphenation (E4).** Liang's algorithm via `hypher` with `hyphenation.en-us` patterns, applied at render time only — the stored text is never modified.

**9.6 OCR post-correction (E9).** Confusable-character substitution map (`rn`→`m`, `cl`→`d`, `0`→`o`, `1`→`l`, `vv`→`w`, …), dictionary lookup, Levenshtein-bounded candidate selection. **Report metric:** word error rate before vs after, on a fixed set of 20 scanned images.

**9.7 Contrast ratio (E5).** WCAG relative-luminance formula, evaluated live as the user picks colours, with a 4.5:1 / 3:1 pass indicator.

---

## 10. Accessibility and non-functional plan

Targeting WCAG 2.2 AA for core flows. A reading-accessibility product that fails an accessibility audit is the worst possible viva finding, so this is scheduled work, not a final-week hope.

- Semantic landmarks, one `h1` per page, logical heading order
- Every control keyboard reachable, visible focus ring, no keyboard traps; the reading ruler is fully keyboard-operable (§4.12)
- Radix primitives for dialogs and menus, so focus trapping and ARIA come correct by default
- Labels on all inputs, errors associated programmatically, never colour-only signalling
- `prefers-reduced-motion` respected; layout survives 200% browser zoom
- Live regions for TTS state and processing progress
- **Verification:** axe-core in the Playwright suite, a manual keyboard-only pass of all six journeys, one screen-reader pass (NVDA), Lighthouse accessibility score recorded before and after remediation as a report metric

Performance: route-level code splitting; the OCR engine loads on demand only; long operations always show determinate progress and never block reader controls. Reliability: every empty, loading, error and unsupported-browser state is designed, not improvised — the brief lists this twice (§4.1, §10) and it is where most student projects visibly thin out.

---

## 11. Milestones

Six milestones matching §14 of the brief, each ending in something demonstrable. Durations are in working days; the calendar is set once the deadline is known.

| M | Milestone | Days | Exit criteria |
|---|---|---|---|
| **M1** | Discovery & design | 4 | Screen map approved · wireframes for 18 routes · design tokens · ER diagram · API contract · repo + CI running — **done, pending review** |
| **M2** | Core platform | 7 | Landing, signup/login/logout, dashboard with real empty states, reader shell renders pasted text, preferences persist per user. **Deployed to the live URL at this point, not at the end.** |
| **M3** | Reading experience | 6 | TTS play/pause/resume/stop · sentence highlighting on all target browsers, word highlighting where supported · ruler keyboard-operable · syllables, fixation bold, contrast-aware themes · all settings persist |
| **M4** | Content processing | 6 | PDF/DOCX/TXT extraction · image OCR in worker with progress · editable review screen · library with readability badges · OCR post-correction + WER measured |
| **M5** | AI & practice | 7 | Provider adapter with real + mock implementations · simplify/summarize/explain/ask · side-by-side diff · generated comprehension questions cached · practice player · SM-2 scheduler · rate limiting |
| **M6** | Insights & release | 7 | Analytics from real recorded sessions · PWA offline · full test suite green · accessibility and security passes with before/after numbers · seeded demo account · docs complete · final deploy |

**Total ≈ 37 working days** for one developer. At 5 days/week that is **~8 weeks**; at a realistic student pace alongside coursework, **10–12 weeks**.

**Compressed track**, if the deadline is 6 weeks or less: hold M1–M4 intact, reduce Tier 1 enhancements to E1 + E2 + E3 (the three that generate report metrics), drop all of Tier 2, and keep M6's testing and deployment days — cutting those is what produces a project that demos once and never again.

**Sequencing rules.** Deploy at M2, not M6: a deployment problem found in week 2 costs a day, found in the last week it costs the submission. Keep a tagged, working build at every milestone end, so there is always something demonstrable if the next milestone runs over. Write the report chapters as each milestone closes, while the decisions are fresh.

---

## 12. Testing strategy

| Layer | Tool | Covers |
|---|---|---|
| Unit | Vitest | Readability, SM-2, syllables, sentence segmentation, OCR correction, contrast ratio — all pure functions, all cheap to test thoroughly |
| API | Supertest | Every endpoint: validation, auth, and **ownership isolation** |
| E2E | Playwright | The six journeys from §5 of the brief, at mobile and desktop widths |
| Accessibility | axe-core + manual | Zero critical violations on core flows; keyboard-only and screen-reader passes |
| Compatibility | Manual matrix | Chrome, Edge, Firefox, Safari desktop; Chrome Android; Safari iOS — recording TTS boundary-event support per browser as a documented finding |

**Authorization is the test suite's first-class concern.** A dedicated Supertest file creates two users and asserts that user A receives 403/404 for every one of user B's documents, sessions, annotations, preferences, practice attempts and analytics. This is §12's hardest acceptance criterion and the one an examiner is most likely to probe by hand.

---

## 13. Mapping to the college report

The brief's §13 is a *developer* handover list. A college submission needs more, and this is usually what runs out of time — not the code.

| Report chapter | Source |
|---|---|
| 1. Introduction | Brief §1–2; problem statement, objectives, scope |
| 2. Literature survey | Dyslexia reading-support research; honest treatment of the font and coloured-overlay evidence; comparison table of existing tools. **Needs 15–20 citations — start collecting in M1** |
| 3. System analysis & requirements | Brief §3, §4, §10, §15; functional and non-functional requirements; feasibility |
| 4. System design | Architecture diagram (§5), ER diagram (§7), use-case, DFD level 0/1, class and sequence diagrams for the TTS and OCR flows |
| 5. Implementation | Stack and justification (§6), module walkthrough, algorithms (§9) |
| 6. Testing | Test plan, cases and results (§12) |
| 7. Results & discussion | **Readability grade reduction · OCR word error rate before/after · Lighthouse and axe scores before/after · TTS browser support matrix · WPM trend · SUS score from a 5–10 user study** |
| 8. Conclusion & future scope | Tier 3 deferred list (§2) |
| Appendices | Screenshots of all 18 routes, key code listings, SUS questionnaire |

**Additional deliverables not in the brief:** UML diagram set, report in the college's template, plagiarism/similarity check, presentation slides, and possibly a paper. Budget 5–7 days for these on top of the 37 development days.

**A small user study is the cheapest way to lift the grade.** Five to ten participants, each reading two passages with and without the tool, plus the standard 10-question System Usability Scale (free, citable, universally recognised). It yields a results chapter with actual data instead of screenshots, and it takes about two days.

---

## 14. Risk register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Word-boundary TTS events absent on iOS/some Android voices | High | Medium | Sentence-chunked utterances make sentence highlighting work everywhere; word level is a runtime-detected upgrade, and the support matrix becomes a report finding rather than a bug |
| Free LLM tier rate-limited or down during the viva | Medium | **High** | Mock provider is the primary demo path; AI results cached in `DocumentVersion` and `PracticeExercise`; the live provider is shown as a second step |
| Ephemeral filesystem destroys demo data | Medium | **High** | Postgres from day one; no binary storage; seed script re-creates the demo account idempotently |
| Free host cold starts make the demo look broken | High | Medium | Warm the instance before the viva; keep a local run as the fallback; PWA offline mode means the reader works regardless |
| Tesseract bundle size/speed disappoints on mobile | Medium | Medium | Lazy-load on the import route, Web Worker so the UI never freezes, determinate progress, service-worker cache after first use |
| Scope exceeds the deadline | **High** | High | Tiered enhancements; compressed track defined in §11; tagged working build at every milestone |
| Student cannot explain generated code at the viva | Medium | **High** | Deliberately conventional architecture; code walkthrough document and a likely-questions sheet produced in M6; the algorithms in §9 are the parts to understand deeply, and they are small, pure functions |
| College synopsis promises features this plan omits | Unknown | High | Resolve before M1 — the synopsis wins any disagreement |

---

## 15. Open decisions

Blocking M1:

1. **Submission deadline**, and any intermediate college review dates.
2. **Has a synopsis/SRS/abstract been filed?** If yes, it governs scope.
3. **College report template and deliverable checklist.**

Needed before the milestone they affect:

4. Supported upload formats and max file size — proposed: PDF, DOCX, TXT, PNG/JPG; 10 MB (M4).
5. Scanned-PDF OCR in v1, or image OCR only? Proposed: image OCR in v1, scanned PDF as a stretch within M4.
6. Email sending available for verification and password reset? Proposed: token-based reset with no email in v1; note as future scope (M2).
7. Teacher/parent sharing and the admin role — proposed: both deferred, `ShareGrant` modelled but unimplemented (M1).
8. Free LLM provider choice — proposed: whichever free tier is most generous at M5; the adapter makes it swappable.
9. Multilingual support — proposed: English only in v1 (§15 of the brief).

Items 4–9 all have a stated default, so **no decision blocks the start of work**. Only items 1–3 do.

---

## 16. Definition of done

Per §17 of the brief: a screen or a button is not a feature; the underlying workflow must function. Concretely, the project is done when:

- All 15 acceptance criteria in §12 of the brief are demonstrated on the **live URL**, not on localhost
- The ownership isolation test suite passes, and a manual attempt to read another user's document via the API fails
- The full journey set passes at mobile and desktop widths
- Accessibility: zero critical axe violations on core flows; keyboard-only completion of all six journeys
- The demo works end to end **with no network** (PWA) and **with no AI provider configured** (mock)
- Repository, README, architecture overview, API documentation, environment example, database setup instructions, ER diagram, test results and deployment notes are all handed over
- The report's results chapter contains real measured numbers, not screenshots
- Atharva can walk through any module and explain it unprompted

---

## Appendix A — Immediate next steps

1. Get answers to open decisions 1–3.
2. Confirm the enhancement tiers — particularly whether E1/E2/E3 are in, since they shape the schema and the report's results chapter.
3. On approval, M1 begins: repository, CI, design tokens, wireframes for the 18 routes, ER diagram, API contract.
4. Per-milestone implementation plans (task-by-task, test-first) are written at the start of each milestone, not now — writing M5's tasks before M2 exists would be guesswork.
