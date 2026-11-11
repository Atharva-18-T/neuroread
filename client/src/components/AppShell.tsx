import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { APP_ROUTES } from '@neuroread/shared';
import { useAuth } from '../lib/auth.js';
import { useAppTheme } from '../lib/app-theme.js';

/** Nav items come from the shared route table, so the two cannot drift. */
const NAV_ITEMS = APP_ROUTES.filter((route) => route.inNav);

export function AppShell() {
  const { user, signOut } = useAuth();
  const { theme, toggle } = useAppTheme();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  return (
    <>
      <a className="nr-skip-link" href="#main">
        Skip to content
      </a>

      <header className="bg-surface border-b border-border">
        <div className="mx-auto max-w-[1180px] px-4 sm:px-8 py-3 flex flex-wrap gap-4 items-center justify-between">
          <NavLink to="/dashboard" className="text-lg font-bold text-accent no-underline">
            NeuroRead AI
          </NavLink>

          <nav
            aria-label="Main"
            className="flex flex-wrap gap-1 items-center order-3 w-full lg:order-none lg:w-auto"
          >
            {/* NavLink sets aria-current="page" itself; tokens.css styles that. */}
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.id} to={item.path} className="nav-link">
                {item.title}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <NavLink
              to="/settings/account"
              className="inline-flex items-center gap-2 min-h-touch px-3 rounded-full border border-border text-sm text-ink no-underline"
            >
              <span
                aria-hidden="true"
                className="w-6 h-6 rounded-full bg-accent text-accent-contrast inline-flex items-center justify-center text-xs font-bold"
              >
                {user?.name.trim().charAt(0).toUpperCase() ?? '?'}
              </span>
              {user?.name.split(' ')[0] ?? 'Account'}
            </NavLink>
            {/* Icon only: the label would push the header onto a second row,
                and the state is already carried by aria-pressed. */}
            <button
              type="button"
              className="btn btn-quiet px-3"
              onClick={toggle}
              aria-pressed={theme === 'dark'}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
                </svg>
              ) : (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
                </svg>
              )}
            </button>
            <button type="button" className="btn btn-quiet" onClick={handleSignOut}>
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-[1180px] px-4 sm:px-8 py-8">
        <Outlet />
      </main>
    </>
  );
}
