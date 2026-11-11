import { Link } from 'react-router-dom';

/**
 * Carries the three things the brief requires in writing: the non-clinical
 * statement, the disclosure about sending text to an AI service, and what is
 * kept and how to delete it. Plain prose rather than legal boilerplate,
 * because the people who most need to read it are the people this is for.
 */
export function AboutPage() {
  return (
    <>
      <a className="nr-skip-link" href="#main">
        Skip to content
      </a>

      <header className="bg-surface border-b border-border">
        <div className="mx-auto max-w-[1152px] px-4 sm:px-8 py-4 flex flex-wrap gap-4 items-center justify-between">
          <Link to="/" className="text-lg font-bold text-accent no-underline">
            NeuroRead AI
          </Link>
          <Link to="/login" className="text-base no-underline hover:underline">
            Sign in
          </Link>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-[760px] px-4 sm:px-8 py-12">
        <h1 className="text-4xl font-bold mb-3">About NeuroRead AI</h1>
        <p className="text-lg leading-relaxed text-muted mb-9">
          A reading tool for people who find reading on screens hard work. You decide how text
          looks, the app can read it to you, and it can put a difficult passage into plainer words.
        </p>

        <section
          aria-labelledby="not-heading"
          className="rounded-lg p-6 mb-8"
          style={{ border: '2px solid #f0d9a0', background: '#fff8e6' }}
        >
          <h2 id="not-heading" className="text-xl font-semibold mb-3" style={{ color: '#14181c' }}>
            This is not a medical product
          </h2>
          <p className="leading-relaxed mb-3" style={{ color: '#495057' }}>
            NeuroRead AI does not diagnose dyslexia, test for it, treat it or claim to detect it. It
            cannot tell you whether you or your child has a reading difficulty.
          </p>
          <p className="leading-relaxed m-0" style={{ color: '#495057' }}>
            Nothing you do here &mdash; no practice score, no reading speed, no amount of time in
            the app &mdash; is used to label you as any kind of reader. If you want an assessment,
            that is a job for a qualified professional, not software.
          </p>
        </section>

        <section aria-labelledby="privacy-heading" className="mb-8">
          <h2 id="privacy-heading" className="text-2xl font-bold mb-4">
            Your reading is private
          </h2>

          <h3 className="text-lg font-semibold mb-2">Files you add are never uploaded</h3>
          <p className="leading-relaxed text-muted mb-5">
            That sounds like a contradiction, so here is what happens. When you choose a PDF, a Word
            file or a photograph, it is opened and read inside your own browser. Only the text that
            comes out of it is sent to your account. The file itself never reaches our server and is
            never stored anywhere.
          </p>

          <h3 className="text-lg font-semibold mb-2">When text goes to an AI service</h3>
          <p className="leading-relaxed text-muted mb-5">
            If you ask for a simpler version, a summary or an explanation, the passage you selected
            is sent to the AI service this installation is configured to use. Only that passage goes
            &mdash; not the whole document, and nothing about who you are. The default setup uses a
            built-in version that runs on this server and sends nothing anywhere at all.
          </p>

          <h3 className="text-lg font-semibold mb-2">What we keep</h3>
          <p className="leading-relaxed text-muted mb-3">
            The text of your documents, your reading settings, where you got to in each document,
            and your practice results. All of it is yours until you delete it.
          </p>
          <p className="leading-relaxed text-muted m-0">
            You can see and change all of it from{' '}
            <Link to="/settings/account">Account and privacy</Link>.
          </p>
        </section>

        <section aria-labelledby="a11y-heading" className="mb-8">
          <h2 id="a11y-heading" className="text-2xl font-bold mb-4">
            Accessibility
          </h2>
          <p className="leading-relaxed text-muted mb-3">
            We are aiming at WCAG 2.2 level AA across the main parts of the app. In practice:
          </p>
          <ul className="pl-6 list-disc leading-loose text-muted mb-4">
            <li>Everything works from the keyboard, including the reading ruler</li>
            <li>Focus is always visible, and never trapped</li>
            <li>Text scales with your browser settings, up to 200%</li>
            <li>Nothing important is signalled by colour alone</li>
            <li>Animation is reduced if your system asks for that</li>
            <li>The colour picker warns you if a combination is too low in contrast to read</li>
          </ul>
          <p className="leading-relaxed text-muted m-0">
            If something here is hard to use, that is a fault worth reporting, not something to work
            around.
          </p>
        </section>

        <section aria-labelledby="fonts-heading" className="mb-8">
          <h2 id="fonts-heading" className="text-2xl font-bold mb-4">
            On fonts, and honest claims
          </h2>
          <p className="leading-relaxed text-muted mb-3">
            You will see tools that promise one font or one background colour fixes reading
            difficulty. The research does not support that. What does seem to help is letting each
            reader adjust things themselves &mdash; bigger text, more space between letters and
            lines, shorter lines, less glare.
          </p>
          <p className="leading-relaxed text-muted m-0">
            So NeuroRead AI ships several typefaces and recommends none of them over the others. Try
            them and keep whichever feels easier. The same goes for the coloured ruler and the bold
            word beginnings: some readers like them, the evidence is mixed, and they are off by
            default.
          </p>
        </section>

        <section aria-labelledby="who-heading" className="border-t border-border pt-7">
          <h2 id="who-heading" className="text-xl font-semibold mb-3">
            Who made this
          </h2>
          <p className="leading-relaxed text-muted mb-5">
            NeuroRead AI is a final-year engineering project by Atharva Keshavrao Thalange. It is
            built with open-source software and open-licensed fonts.
          </p>
          <Link to="/" className="btn btn-secondary">
            Back to the home page
          </Link>
        </section>
      </main>
    </>
  );
}
