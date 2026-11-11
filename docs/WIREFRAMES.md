# NeuroRead AI — wireframes

**Canvas:** <https://claude.ai/artifact/3fLpE2MHeFnqPTtnt3dCFh>

> The canvas is **private**. Nobody else can open that link until it is shared
> from the page's own Share menu.

M1 deliverable: every route in the agreed screen map, drawn at wireframe
fidelity so the structure can be approved before any visual design work starts.

## What is on it

21 artboards: a cover with a clickable index, the 18 routes from
[`shared/src/routes.ts`](../shared/src/routes.ts), and two mobile screens.

| Group                        | Artboards                                                             |
| ---------------------------- | --------------------------------------------------------------------- |
| Entry and account            | Landing · Demo · Sign up · Sign in · Forgot password · Reset password |
| Dashboard, library, import   | Dashboard · Library · Import · Check the text                         |
| The reader                   | Reader · Reading settings                                             |
| Practice and progress        | Practice hub · Exercise player · Progress                             |
| Account, information, errors | Account and privacy · About · Not found                               |
| Mobile                       | Reader at 390px · Dashboard at 390px                                  |

Desktop screens are drawn at 1280px and are fluid, so they reflow rather than
shrink. The two mobile artboards are fixed 390 × 844 device frames.

## Fidelity

These are wireframes, not the design. Grey blocks stand in for images and
charts; type, colour and spacing are deliberately plain. The point is to settle
what goes on each screen, what it is called, and what a new user sees before
they have any data — all of which is expensive to change later and cheap to
change now.

The colours used are the real design tokens from
[`client/src/styles/tokens.css`](../client/src/styles/tokens.css), so the
wireframes and the implementation cannot drift on palette.

## What each artboard carries

Most screens include a yellow developer note recording decisions that are not
visible in the layout — why the forgot-password wording is hedged, why the
reader queues one utterance per sentence, why analytics show an empty state
instead of zeroes, which open decision still affects that screen.

Empty states are drawn, not described. The brief lists them twice (§4.1, §10)
and they are where student projects visibly thin out, so Dashboard, Library,
Practice and Progress each show theirs.

## Review checklist

Worth confirming before M2 starts, because each one is cheap now:

1. **Navigation** — six items (Dashboard, Library, Add reading, Practice,
   Progress, Reading settings) plus the account menu. Right set? Right names?
2. **"Add reading"** — chosen over "Import" or "Upload" because it is plainer.
   Agreed?
3. **The reader's assistant panel** — a right-hand panel on desktop, a bottom
   sheet on mobile. Alternative: a modal over the text.
4. **Reading settings as its own route** — rather than only a panel inside the
   reader. Currently both: the Aa button opens a short panel, the full page
   lives at `/settings/reading`.
5. **Practice tone** — one exercise at a time, no scores, no sound effects, no
   leaderboards. The "this is practice, not a test" copy is deliberate.
6. **The grade badge** — showing a measured reading level on every document.
   Useful, or does it risk feeling like a judgement?
7. **Demo scope** — sample passages plus paste, no upload, nothing saved.

## Changing them

The canvas is editable in place: text can be retyped, elements restyled and
frames moved without touching this repository. Structural changes — adding a
route, renaming one — should land in `shared/src/routes.ts` too, since that file
is what the router, the navigation and the end-to-end tests read.
