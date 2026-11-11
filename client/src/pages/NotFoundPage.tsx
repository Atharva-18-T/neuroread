import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.js';

export function NotFoundPage() {
  const { user } = useAuth();

  return (
    <main id="main" className="mx-auto max-w-[620px] px-4 py-20 text-center">
      <p className="text-sm uppercase tracking-wider text-muted mb-2.5">Page not found</p>
      <h1 className="text-3xl font-bold leading-tight mb-4">We cannot find that page</h1>
      <p className="text-lg leading-relaxed text-muted mb-8">
        The link may be old, or the document may have been deleted. Nothing is wrong with your
        account.
      </p>

      <div className="flex flex-wrap gap-3.5 justify-center">
        {user ? (
          <>
            <Link to="/dashboard" className="btn">
              Go to my dashboard
            </Link>
            <Link to="/import" className="btn btn-secondary">
              Add something to read
            </Link>
          </>
        ) : (
          <>
            <Link to="/" className="btn">
              Go to the home page
            </Link>
            <Link to="/login" className="btn btn-secondary">
              Sign in
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
