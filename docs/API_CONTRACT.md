# NeuroRead AI — API contract

The authoritative version of this contract lives in code, in
`shared/src/schemas/` and `shared/src/routes.ts`, and both the client and the
server import it. This document is the readable companion for review and for
the report's design chapter.

Implements section 8 of the client brief.

---

## Conventions

**Base** — all endpoints are under `/api`. In development the client runs on
port 5173 and proxies to the server on 4000. In production the server serves the
built client, so there is one origin and no CORS.

**Auth** — an httpOnly, `SameSite=Lax`, `Secure` (in production) session cookie.
Private endpoints return `401 UNAUTHENTICATED` without a valid session.

**Ownership** — every private endpoint filters by the session user. Requesting
another user's record returns `404 NOT_FOUND` rather than `403`, so the API does
not confirm that an id exists.

**Validation** — request bodies are parsed with the zod schema named in each
row. A failure returns `400 VALIDATION_FAILED` with a `details` array of
`{ path, message }`.

**Errors** — one shape everywhere:

```json
{ "error": { "code": "NOT_FOUND", "message": "Not found.", "details": null } }
```

| Code                      | Status | Meaning                                      |
| ------------------------- | ------ | -------------------------------------------- |
| `VALIDATION_FAILED`       | 400    | Body or query failed its schema              |
| `UNAUTHENTICATED`         | 401    | No valid session                             |
| `FORBIDDEN`               | 403    | Authenticated but not permitted              |
| `NOT_FOUND`               | 404    | No such record, or not the caller's          |
| `CONFLICT`                | 409    | Email already registered                     |
| `PAYLOAD_TOO_LARGE`       | 413    | Over the size cap                            |
| `UNSUPPORTED_MEDIA_TYPE`  | 415    | File type not accepted                       |
| `RATE_LIMITED`            | 429    | Per-user limit hit on an AI route            |
| `AI_PROVIDER_UNAVAILABLE` | 503    | Provider failed or timed out                 |
| `INTERNAL`                | 500    | Unexpected; detail is logged, never returned |

**Rate limits** — AI routes are capped per user per hour by
`AI_REQUESTS_PER_HOUR` (default 30). Every call is recorded in `AiUsageLog`.

---

## Authentication

| Method | Path                        | Body schema                   | Returns                                          |
| ------ | --------------------------- | ----------------------------- | ------------------------------------------------ |
| POST   | `/api/auth/register`        | `registerRequestSchema`       | `CurrentUser`, sets session cookie               |
| POST   | `/api/auth/login`           | `loginRequestSchema`          | `CurrentUser`, sets session cookie               |
| POST   | `/api/auth/logout`          | —                             | `204`, clears cookie and deletes the session row |
| GET    | `/api/auth/me`              | —                             | `CurrentUser`                                    |
| POST   | `/api/auth/forgot-password` | `forgotPasswordRequestSchema` | `202` always                                     |
| POST   | `/api/auth/reset-password`  | `resetPasswordRequestSchema`  | `204`                                            |
| POST   | `/api/auth/change-password` | `changePasswordRequestSchema` | `204`                                            |

`forgot-password` returns `202` whether or not the email exists — otherwise the
endpoint is an account-enumeration oracle. Open decision 6 covers whether email
delivery exists in v1; until it does, the token is surfaced to the developer in
the server log only.

## Preferences

| Method | Path               | Body schema                      | Returns             |
| ------ | ------------------ | -------------------------------- | ------------------- |
| GET    | `/api/preferences` | —                                | `ReaderPreferences` |
| PUT    | `/api/preferences` | `updatePreferencesRequestSchema` | `ReaderPreferences` |

PUT accepts a partial object, so a single slider does not have to send all 23
fields. Defaults come from `DEFAULT_READER_PREFERENCES`, which the Prisma
schema mirrors.

## Documents

| Method | Path                          | Schema                             | Returns                      |
| ------ | ----------------------------- | ---------------------------------- | ---------------------------- |
| GET    | `/api/documents`              | `listDocumentsQuerySchema` (query) | `DocumentSummary[]` + cursor |
| POST   | `/api/documents`              | `createDocumentRequestSchema`      | `DocumentDetail`             |
| GET    | `/api/documents/:id`          | —                                  | `DocumentDetail`             |
| PATCH  | `/api/documents/:id`          | `updateDocumentRequestSchema`      | `DocumentDetail`             |
| DELETE | `/api/documents/:id`          | —                                  | `204`                        |
| GET    | `/api/documents/:id/versions` | —                                  | version list                 |
| POST   | `/api/documents/:id/versions` | `createVersionRequestSchema`       | created version              |

The server receives **text, never files** — extraction and OCR happen in the
browser (plan section 5). On create and on any text change the server recomputes
`charCount`, `wordCount` and both readability scores, so those columns can never
disagree with the stored text.

## Annotations

| Method | Path                           | Schema                          | Returns        |
| ------ | ------------------------------ | ------------------------------- | -------------- |
| GET    | `/api/annotations?documentId=` | —                               | `Annotation[]` |
| POST   | `/api/annotations`             | `createAnnotationRequestSchema` | `Annotation`   |
| DELETE | `/api/annotations/:id`         | —                               | `204`          |

## AI tools

| Method | Path                         | Request                          | Response                    |
| ------ | ---------------------------- | -------------------------------- | --------------------------- |
| POST   | `/api/ai/simplify`           | `simplifyRequestSchema`          | `SimplifyResponse`          |
| POST   | `/api/ai/summarize`          | `summarizeRequestSchema`         | `SummarizeResponse`         |
| POST   | `/api/ai/explain`            | `explainRequestSchema`           | `ExplainResponse`           |
| POST   | `/api/ai/ask`                | `askRequestSchema`               | `AskResponse`               |
| POST   | `/api/ai/generate-questions` | `generateQuestionsRequestSchema` | `GenerateQuestionsResponse` |

Every response carries `generated: true`, the `provider` and whether it was
`cached`, so the UI can always label output as AI-generated (brief section 11)
and `mock` is visible rather than disguised as a real model.

`simplify` returns measured readability for both the original and the result —
this is enhancement E1, and it is what makes the simplification claim checkable.

`ask` returns `groundedInPassage: false` when the passage does not contain
enough to answer, instead of inventing one (brief section 4.15).

The API key never leaves the server. `AI_PROVIDER=mock` needs no key at all and
is the default demo path.

## Reading sessions and progress

| Method | Path                        | Schema                              | Returns           |
| ------ | --------------------------- | ----------------------------------- | ----------------- |
| POST   | `/api/reading-sessions`     | `startReadingSessionRequestSchema`  | `ReadingSession`  |
| PATCH  | `/api/reading-sessions/:id` | `updateReadingSessionRequestSchema` | `ReadingSession`  |
| PUT    | `/api/progress/:documentId` | `updateProgressRequestSchema`       | `ReadingProgress` |

`durationSec` and `wpm` are computed from server timestamps. The client sends
`wordsRead` and a `finish` flag; it does not send a duration.

## Practice

| Method | Path                      | Schema                              | Returns                  |
| ------ | ------------------------- | ----------------------------------- | ------------------------ |
| GET    | `/api/practice/due`       | —                                   | `DueSummary`             |
| GET    | `/api/practice/exercises` | —                                   | `Exercise[]`             |
| POST   | `/api/practice/sessions`  | `startPracticeSessionRequestSchema` | `PracticeSessionSummary` |
| POST   | `/api/practice/attempts`  | `submitAttemptRequestSchema`        | `AttemptResult`          |

The attempt body carries an SM-2 `quality` grade (0–5). The server recomputes
the schedule and writes `WordDifficulty`, so the interval cannot be influenced
from the browser. `AttemptResult.nextDueAt` tells the UI when the item returns.

## Analytics

| Method | Path                      | Schema                         | Returns             |
| ------ | ------------------------- | ------------------------------ | ------------------- |
| GET    | `/api/analytics/summary`  | —                              | `AnalyticsSummary`  |
| GET    | `/api/analytics/timeline` | `analyticsTimelineQuerySchema` | `AnalyticsTimeline` |

Every figure is an aggregate over the caller's own rows. `hasAnyActivity` exists
so a new user sees a real empty state rather than a row of zeroes dressed up as
data — section 12 of the brief requires analytics to come from actual saved
activity.

## Operations

| Method | Path          | Returns                             |
| ------ | ------------- | ----------------------------------- |
| GET    | `/api/health` | `{ status, env, aiProvider, time }` |

Public, and useful for keeping a free-tier instance warm before a demo.

---

## Not in v1

Sharing endpoints (teacher/parent access) are deferred under open decision 7.
`ShareGrant` exists in the schema so the ERD is complete, but no route reads or
writes it.
