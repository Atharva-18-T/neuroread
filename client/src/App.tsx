import {
  APP_ROUTES,
  DEFAULT_READER_PREFERENCES,
  contrastVerdict,
  scoreReadability,
} from '@neuroread/shared';

/**
 * M1 scaffold page.
 *
 * Routing and the real screens land in M2. This page exists to prove the
 * toolchain end to end - shared package, design tokens, reader surface - and to
 * show the agreed screen map next to what has actually been built, so progress
 * is never guessed at.
 */

const SAMPLE = 'The cat sat on the mat. It was a warm afternoon and nothing much happened.';

export function App() {
  const readability = scoreReadability(SAMPLE);
  const { fgColor, bgColor } = DEFAULT_READER_PREFERENCES;

  return (
    <>
      <a className="nr-skip-link" href="#main">
        Skip to content
      </a>

      <header
        style={{
          borderBottom: '1px solid var(--nr-border)',
          padding: 'var(--nr-space-4) var(--nr-space-6)',
        }}
      >
        <p style={{ color: 'var(--nr-accent)', fontWeight: 700, margin: 0 }}>NeuroRead AI</p>
        <p style={{ color: 'var(--nr-text-muted)', fontSize: 'var(--nr-text-sm)', margin: 0 }}>
          Milestone 1 scaffold &mdash; design system, data model and API contract
        </p>
      </header>

      <main
        id="main"
        style={{ padding: 'var(--nr-space-8) var(--nr-space-6)', maxWidth: 900, margin: '0 auto' }}
      >
        <h1 style={{ fontSize: 'var(--nr-text-3xl)', marginTop: 0 }}>Project scaffold</h1>

        <p style={{ color: 'var(--nr-text-muted)' }}>
          NeuroRead AI is an educational accessibility tool. It does not diagnose, treat or claim to
          detect dyslexia.
        </p>

        <section aria-labelledby="checks-heading">
          <h2 id="checks-heading" style={{ fontSize: 'var(--nr-text-xl)' }}>
            Toolchain checks
          </h2>
          <ul>
            <li>
              Readability of the sample passage: grade{' '}
              <strong>{readability.fleschKincaidGrade}</strong>, reading ease{' '}
              <strong>{readability.fleschReadingEase}</strong>
            </li>
            <li>
              Default reader theme contrast: <strong>{contrastVerdict(fgColor, bgColor)}</strong>
            </li>
            <li>
              Routes defined in the shared screen map: <strong>{APP_ROUTES.length}</strong>
            </li>
          </ul>
        </section>

        <section aria-labelledby="reader-heading">
          <h2 id="reader-heading" style={{ fontSize: 'var(--nr-text-xl)' }}>
            Reading surface
          </h2>
          <div
            className="nr-reader-surface"
            data-reader-theme="LIGHT"
            style={{ paddingBlock: 'var(--nr-space-6)', borderRadius: 'var(--nr-radius-md)' }}
          >
            <p>{SAMPLE}</p>
            <p>
              Every presentation value here &mdash; font, size, spacing, width and colour &mdash; is
              a CSS variable written from the signed-in reader&rsquo;s saved preferences.
            </p>
          </div>
        </section>

        <section aria-labelledby="routes-heading">
          <h2 id="routes-heading" style={{ fontSize: 'var(--nr-text-xl)' }}>
            Screen map
          </h2>
          <table
            style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--nr-text-sm)' }}
          >
            <caption className="nr-visually-hidden">
              The agreed route list and its access level
            </caption>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '2px solid var(--nr-border)' }}>
                <th scope="col" style={{ padding: 'var(--nr-space-2)' }}>
                  Route
                </th>
                <th scope="col" style={{ padding: 'var(--nr-space-2)' }}>
                  Screen
                </th>
                <th scope="col" style={{ padding: 'var(--nr-space-2)' }}>
                  Access
                </th>
              </tr>
            </thead>
            <tbody>
              {APP_ROUTES.map((route) => (
                <tr key={route.id} style={{ borderBottom: '1px solid var(--nr-border)' }}>
                  <td style={{ padding: 'var(--nr-space-2)', fontFamily: 'monospace' }}>
                    {route.path}
                  </td>
                  <td style={{ padding: 'var(--nr-space-2)' }}>{route.title}</td>
                  <td style={{ padding: 'var(--nr-space-2)', color: 'var(--nr-text-muted)' }}>
                    {route.access}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </main>
    </>
  );
}
