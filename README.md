# NeuroRead AI

An adjustable reading companion for people with dyslexia and other reading
difficulties. Bring in text — pasted, uploaded, or photographed — then read it
in a customizable reader that can speak it aloud with synchronized
highlighting, simplify difficult passages, answer questions about them, and turn
them into practice exercises.

**NeuroRead AI is an educational accessibility tool. It does not diagnose, treat
or claim to detect dyslexia, and it never labels a user based on their activity.**

Final-year B.Tech (CSE) project · Project owner: Atharva Keshavrao Thalange

---

## Status

**All six milestones are built.** Reading, speech, document import, OCR, the AI
assistant, practice and progress all work end to end. What is not done is the
deployment: that needs a hosting account and a database, which only the project
owner can create.

| Milestone | Scope                                                              | State               |
| --------- | ------------------------------------------------------------------ | ------------------- |
| M1        | Design system, screen map, ER diagram, API contract, repo + CI     | done                |
| M2        | Landing, auth, dashboard, reader shell, preferences, first deploy  | done                |
| M3        | Text-to-speech, highlighting, focus ruler, syllables, themes       | done                |
| M4        | PDF/DOCX extraction, OCR, extraction review, library               | done                |
| M5        | AI simplify/summarize/explain/ask, generated questions, practice   | done                |
| M6        | Analytics, PWA offline, accessibility and security passes, release | built; not deployed |

Full plan: [docs/NeuroRead_AI_Project_Plan.md](docs/NeuroRead_AI_Project_Plan.md)

---

## Getting started

Requires **Node 20 or newer** (`node -v` to check). Everything else is
installed by the steps below. Follow them in order.

You do **not** need to install PostgreSQL, and you do **not** need an API key
or a paid account — the whole application runs offline.

### 1. Clone

```bash
git clone https://github.com/surajthalange/neuroread-ai.git
```

```bash
cd neuroread-ai
```

### 2. Install

```bash
npm install
```

This takes a few minutes and pulls a few hundred megabytes — it downloads a
PostgreSQL build and a browser for the tests. It looks like it has frozen when
it has not; let it finish.

### 3. Get a database

No PostgreSQL on your machine? This downloads and runs a real one from inside
the project — nothing to install, nothing to configure. Give it its own
terminal and leave it running:

```bash
npm run db:local
```

It prints a `DATABASE_URL=` line. Copy that line; the next step needs it.

Prefer a hosted database? The free tier at [Neon](https://neon.tech) or
[Supabase](https://supabase.com) is plenty. Use the connection string it gives
you instead.

### 4. Create your settings file

Copy the example file, on Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

or on macOS and Linux:

```bash
cp .env.example .env
```

Then open `.env` and set two values:

- `DATABASE_URL` — the line from step 3
- `SESSION_SECRET` — any long random string. To generate one:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`.env` is ignored by git, so your values stay on your machine.

### 5. Create the tables and a demo account

In a second terminal, leaving the database running in the first:

```bash
npm run db:deploy
```

```bash
npm run db:seed
```

### 6. Run it

```bash
npm run dev
```

Open <http://localhost:5173> and sign in with the demo account the seed just
printed:

- **demo@neuroread.test**
- **read-with-me-today**

It comes with three documents, a fortnight of reading history, words queued
for practice and some badges earned, so every screen has something real on it.

The client runs on <http://localhost:5173> and the API on
<http://localhost:4000>.

`AI_PROVIDER` defaults to `mock`, so nothing needs an API key and the whole
application works with no network.

### If something will not start

- **Port already in use** — something else is on 4000 or 5173. Set `PORT` in
  your settings file for the API, and start the client with
  `API_PORT=<that port> npm run dev`. The client logs which API it proxies to.
- **Cannot reach the database** — check the `npm run db:local` terminal is
  still running, and that `DATABASE_URL` matches the line it printed.
- **`db:deploy` says the schema is not empty** — the tables are already there.
  Carry on to the seed.
- **Tests refuse to run** — that is deliberate. They delete every row, so they
  only run against a database whose name contains `test`.

The same steps are in [NeuroRead-Setup-Steps.txt](NeuroRead-Setup-Steps.txt)
and a Word version beside it, for handing to someone who has not cloned the
repository yet.

---

## Commands

| Command               | Does                                                  |
| --------------------- | ----------------------------------------------------- |
| `npm run dev`         | API and client together, both watching                |
| `npm run build`       | Production client build into `client/dist`            |
| `npm start`           | Production server, serving that build from one origin |
| `npm test`            | Unit, integration and structural a11y tests (vitest)  |
| `npm run test:a11y`   | Full browser accessibility audit (needs the app up)   |
| `npm run typecheck`   | `tsc --noEmit` across all three workspaces            |
| `npm run lint`        | ESLint, including `jsx-a11y` accessibility rules      |
| `npm run format`      | Prettier, write                                       |
| `npm run verify`      | Everything CI runs, in one command                    |
| `npm run db:migrate`  | Create a new migration while developing               |
| `npm run db:deploy`   | Apply existing migrations (what a deploy runs)        |
| `npm run db:status`   | Show which migrations the database has                |
| `npm run db:studio`   | Browse the database                                   |
| `npm run db:validate` | Check the schema without connecting                   |

---

## Tests and the database

Most tests are pure and need nothing. The ones that prove a reader cannot reach
another reader's rows do need a real PostgreSQL, because that guarantee lives in
the queries themselves — a mock would only prove the mock.

So they skip themselves when `DATABASE_URL` is not reachable, and the run says
how many were skipped. CI starts a PostgreSQL service and runs them on every
push. To run them locally, point `DATABASE_URL` at a throwaway database and
create the schema once:

```bash
npx prisma db push --schema server/prisma/schema.prisma
```

Never point it at a database with real data: the suite truncates between tests.

## Layout

```
shared/     types, zod schemas, pure algorithms used by both sides
  src/schemas/    the API contract, in code
  src/routes.ts   the 18 client routes and every API path
  src/text/       readability scoring (E1)
  src/color/      WCAG contrast (E5)
server/     Express API
  prisma/schema.prisma   16 models; source of the ER diagram
  src/app.ts             middleware stack, mounts feature routers
  src/auth/              password hashing, sessions
client/     React + TypeScript + Vite
  src/styles/tokens.css  design tokens; the reader layer is runtime-driven
docs/       plan, ER diagram, API contract
```

`shared` is consumed as TypeScript source by both sides, so there is no build
order between packages.

---

## Architecture in brief

A single deployable monolith. Deliberately conventional — this code has to be
explained in a viva, so there is nothing clever in it.

- **Extraction and OCR run in the browser.** Documents never reach the server.
  That satisfies the brief's privacy requirements by construction, costs no
  server CPU, and keeps the heaviest feature off a free-tier timeout.
- **One origin in production.** The server serves the built client, which
  removes CORS and `SameSite=None` cookie handling entirely.
- **The AI provider is an adapter with a mock implementation**, chosen by
  environment variable. The mock is the primary demo path, not a dev stub.
- **Sessions, not JWT.** A session table gives instant logout and inspectable
  state, with no refresh-token logic to get wrong.
- **PostgreSQL, not SQLite.** A live URL is a required deliverable, and free
  hosts wipe the filesystem on redeploy.

Passwords use node's built-in `scrypt` rather than argon2: argon2 bindings need
a native build toolchain, and a dependency that will not install on the project
owner's laptop is a worse outcome than the difference between two memory-hard
functions that are both on OWASP's recommended list.

---

## Documentation

| Document                                          | Contents                                               |
| ------------------------------------------------- | ------------------------------------------------------ |
| [Project plan](docs/NeuroRead_AI_Project_Plan.md) | Scope, enhancements, milestones, risks, open decisions |
| [ER diagram](docs/ERD.md)                         | All 16 models and the reasoning behind them            |
| [API contract](docs/API_CONTRACT.md)              | Every endpoint, its schema and its error codes         |
| [Features](docs/FEATURES.md)                      | What is built, and where each feature lives            |
| [Wireframes](docs/WIREFRAMES.md)                  | All 18 routes plus two mobile screens, for review      |
| Client brief                                      | `NeuroRead_AI_Client_Project_Brief_for_Developer.docx` |

---

## Licence

Not yet decided. Treat as all rights reserved until the project owner chooses.
