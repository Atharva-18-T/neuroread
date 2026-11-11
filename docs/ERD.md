# NeuroRead AI — Entity Relationship Diagram

Generated from `server/prisma/schema.prisma`. Keep the two in step: the schema
is the source of truth, this file is the version that goes in the report.

Required by section 9 of the client brief ("the developer must provide an ER
diagram or equivalent schema documentation") and by the report's design chapter.

## Diagram

```mermaid
erDiagram
    User ||--o| UserPreference : "has one"
    User ||--o{ Session : "signs in with"
    User ||--o{ PasswordResetToken : "requests"
    User ||--o{ Document : "owns"
    User ||--o{ ReadingSession : "records"
    User ||--o{ ReadingProgress : "resumes from"
    User ||--o{ Annotation : "writes"
    User ||--o{ WordDifficulty : "is scheduled on"
    User ||--o{ PracticeSession : "completes"
    User ||--o{ PracticeAttempt : "answers"
    User ||--o{ AssistantMessage : "asks"
    User ||--o{ AiUsageLog : "consumes"
    User ||--o{ ShareGrant : "grants"

    Document ||--o{ DocumentVersion : "has simplified or summarised"
    Document ||--o{ ReadingSession : "is read in"
    Document ||--o| ReadingProgress : "tracks position in"
    Document ||--o{ Annotation : "is highlighted in"
    Document ||--o{ PracticeExercise : "generates"
    Document ||--o{ AssistantMessage : "is discussed in"
    Document ||--o{ ShareGrant : "may be shared by"

    PracticeSession ||--o{ PracticeAttempt : "contains"
    PracticeExercise ||--o{ PracticeAttempt : "is answered by"

    User {
        string id PK
        string name
        string email UK
        string passwordHash
        datetime emailVerifiedAt
        datetime createdAt
        datetime updatedAt
        datetime deletedAt
    }

    Session {
        string id PK
        string userId FK
        string tokenHash UK
        datetime expiresAt
        string userAgent
        datetime createdAt
    }

    PasswordResetToken {
        string id PK
        string userId FK
        string tokenHash UK
        datetime expiresAt
        datetime usedAt
        datetime createdAt
    }

    UserPreference {
        string id PK
        string userId UK
        string fontFamily
        int fontSizePx
        float lineHeight
        float letterSpacingEm
        float wordSpacingEm
        int paragraphSpacingPx
        int textWidthCh
        enum theme
        string fgColor
        string bgColor
        boolean rulerEnabled
        int rulerHeightPx
        float rulerOpacity
        string rulerTint
        boolean syllableSplit
        boolean fixationBold
        boolean posColoring
        float speechRate
        float speechPitch
        string speechVoiceUri
        enum highlightMode
        datetime updatedAt
    }

    Document {
        string id PK
        string userId FK
        string title
        enum sourceType
        string originalFilename
        string mimeType
        int sizeBytes
        int pageCount
        enum status
        text extractedText
        int charCount
        int wordCount
        float fleschReadingEase
        float fleschKincaidGrade
        string language
        string errorMessage
        datetime createdAt
        datetime updatedAt
        datetime deletedAt
    }

    DocumentVersion {
        string id PK
        string documentId FK
        enum kind
        text text
        string provider
        string model
        float fleschKincaidGrade
        datetime createdAt
    }

    Annotation {
        string id PK
        string userId FK
        string documentId FK
        int startOffset
        int endOffset
        text quotedText
        string color
        text note
        datetime createdAt
    }

    ReadingSession {
        string id PK
        string userId FK
        string documentId FK
        datetime startedAt
        datetime endedAt
        int durationSec
        int wordsRead
        float wpm
        boolean completed
    }

    ReadingProgress {
        string id PK
        string userId FK
        string documentId FK
        int lastCharOffset
        int lastParagraphIndex
        float percentComplete
        datetime updatedAt
    }

    WordDifficulty {
        string id PK
        string userId FK
        string word
        float easeFactor
        int intervalDays
        int repetitions
        int lapses
        datetime dueAt
        int lastResult
        datetime createdAt
        datetime updatedAt
    }

    PracticeExercise {
        string id PK
        string documentId FK
        enum type
        text prompt
        json payloadJson
        int difficulty
        enum source
        datetime createdAt
    }

    PracticeSession {
        string id PK
        string userId FK
        datetime startedAt
        datetime endedAt
        int exerciseCount
        int correctCount
        float scorePercent
    }

    PracticeAttempt {
        string id PK
        string userId FK
        string exerciseId FK
        string practiceSessionId FK
        text response
        boolean isCorrect
        int timeMs
        datetime attemptedAt
    }

    AssistantMessage {
        string id PK
        string userId FK
        string documentId FK
        enum role
        text content
        string provider
        string model
        datetime createdAt
    }

    AiUsageLog {
        string id PK
        string userId FK
        enum kind
        string provider
        enum status
        int latencyMs
        string errorCode
        datetime createdAt
    }

    ShareGrant {
        string id PK
        string ownerId FK
        string granteeEmail
        enum scope
        string documentId FK
        datetime expiresAt
        datetime revokedAt
        datetime createdAt
    }
```

## Design notes worth defending in a viva

**1. Every private table carries `userId`.**
Authorization is a query filter, not an afterthought. Section 12 of the brief
requires that one user cannot reach another's records, and the test suite
asserts it endpoint by endpoint.

**2. No uploaded file is ever stored.**
Extraction and OCR run in the browser; only the resulting text is persisted.
Section 9 of the brief forbids putting binaries in table rows, and free hosting
filesystems are wiped on redeploy, so there is nowhere good to put them anyway.
Keeping only text is simpler, cheaper and more private than the alternative.

**3. `DocumentVersion` separates generated text from source text.**
The original is never overwritten, which is what section 4.10 requires, and a
cached simplified version means a demo survives an AI provider outage.

**4. Reading time is computed server-side.**
`ReadingSession.durationSec` and `wpm` are derived from server timestamps rather
than accepted from the browser, because analytics must reflect real activity.

**5. `WordDifficulty` is the SM-2 scheduler's state.**
One row per word the reader has struggled with. `easeFactor`, `intervalDays`
and `repetitions` are exactly the variables the algorithm updates.

**6. `AiUsageLog` holds no passage text.**
It records that a request happened, how long it took and whether it failed —
enough for rate limiting and for the report's performance table, with none of
the user's reading material.

**7. `ShareGrant` is modelled but unused in v1.**
Teacher and parent access is deferred (open decision 7). Modelling it now keeps
the ERD honest about where it would attach without shipping an unreviewed
consent flow.

## Regenerating

```bash
npm run db:validate
```

After editing the schema, update the Mermaid block above in the same commit.
