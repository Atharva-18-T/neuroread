import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.js';

const FEATURES = [
  {
    title: 'Read it the way you want',
    body: 'Font, size, spacing, line length and colour. Nothing is forced on you, because what helps one reader does not help another.',
  },
  {
    title: 'Hear it read aloud',
    body: 'Follow the sentence being spoken, and each word where your browser supports it.',
  },
  {
    title: 'Ask for simpler words',
    body: 'Rewrite a hard paragraph in plainer language. The original always stays next to it.',
  },
  {
    title: 'Text from photos',
    body: 'Photograph a worksheet or a textbook page and read it on screen. You check the text before it is saved.',
  },
  {
    title: 'Practice that adapts',
    body: 'Words you find hard come back more often. Words you know come back rarely.',
  },
  {
    title: 'Your own progress',
    body: 'Time spent, pages read, practice results. Only yours, and only ever shown to you.',
  },
];

export function LandingPage() {
  const { user } = useAuth();

  return (
    <>
      <a className="nr-skip-link" href="#main">
        Skip to content
      </a>

      <header className="bg-surface border-b border-border">
        <div className="mx-auto max-w-[1152px] px-4 sm:px-8 py-4 flex flex-wrap gap-4 items-center justify-between">
          <span className="text-lg font-bold text-accent">NeuroRead AI</span>
          <nav aria-label="Main" className="flex flex-wrap gap-5 items-center">
            <Link to="/about" className="text-base no-underline hover:underline">
              About
            </Link>
            {user ? (
              <Link to="/dashboard" className="btn">
                Go to my dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="text-base no-underline hover:underline">
                  Sign in
                </Link>
                <Link to="/signup" className="btn">
                  Create account
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main">
        <section className="mx-auto max-w-[1152px] px-4 sm:px-8 pt-16 pb-12 flex flex-wrap gap-12 items-center">
          <div className="flex-[999_1_420px] min-w-0">
            <h1 className="text-4xl sm:text-5xl font-bold leading-tight mb-5">
              Reading, set up the way you read best
            </h1>
            <p className="text-lg leading-relaxed text-muted max-w-[560px] mb-8">
              Bring in any text. Change how it looks, listen while you follow along, ask for a
              simpler version, and practise the words you find hard.
            </p>
            <div className="flex flex-wrap gap-3.5">
              <Link to={user ? '/dashboard' : '/signup'} className="btn">
                {user ? 'Go to my dashboard' : 'Create a free account'}
              </Link>
              <Link to="/about" className="btn btn-secondary">
                How it works
              </Link>
            </div>
            <p className="mt-5 text-sm text-muted">No card, no cost. Your documents stay yours.</p>
          </div>

          <div className="flex-[1_1_320px] min-w-0">
            <div
              className="nr-reader-surface rounded-lg py-7 border border-border"
              data-reader-theme="LIGHT"
            >
              <p>This is the reading surface.</p>
              <p>Every part of how it looks is yours to change.</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="features-heading" className="bg-surface border-y border-border">
          <div className="mx-auto max-w-[1152px] px-4 sm:px-8 py-14">
            <h2 id="features-heading" className="text-3xl font-bold mb-8">
              What is in it
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <div key={feature.title} className="border border-border rounded-md p-5">
                  <h3 className="text-base font-semibold mb-2">{feature.title}</h3>
                  <p className="text-sm leading-relaxed text-muted">{feature.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1152px] px-4 sm:px-8 py-14 flex flex-wrap gap-10">
          <div className="flex-[1_1_380px] min-w-0">
            <h2 className="text-xl font-semibold mb-2.5">What this is not</h2>
            <p className="leading-relaxed text-muted">
              NeuroRead AI is a reading tool, not a medical one. It does not diagnose, treat or
              claim to detect dyslexia, and nothing you do here is used to label you. If you want an
              assessment, speak to a qualified professional.
            </p>
          </div>
          <div className="flex-[1_1_380px] min-w-0">
            <h2 className="text-xl font-semibold mb-2.5">Built to be usable</h2>
            <p className="leading-relaxed text-muted">
              Everything works from the keyboard, focus is always visible, and text scales with your
              browser settings. Where we send text to an AI service to simplify it, we say so and
              ask first.
            </p>
          </div>
        </section>
      </main>

      <footer className="bg-surface border-t border-border">
        <div className="mx-auto max-w-[1152px] px-4 sm:px-8 py-7 flex flex-wrap gap-5 justify-between items-center">
          <span className="text-sm text-muted">
            A final-year project by Atharva Keshavrao Thalange
          </span>
          <Link to="/about" className="text-sm">
            About, privacy and accessibility
          </Link>
        </div>
      </footer>
    </>
  );
}
