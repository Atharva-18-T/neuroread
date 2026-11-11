import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../lib/auth.js';

/**
 * Guards the private routes.
 *
 * This is convenience, not security: every private API route checks the
 * session itself, so removing this component would make the UI confusing but
 * would not expose anyone's data.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // Waiting on the first /me call. Redirecting now would bounce a signed-in
  // reader to the sign-in page on every page load.
  if (loading) {
    return (
      <p role="status" className="mx-auto max-w-[1180px] px-8 py-16 text-muted">
        Loading&hellip;
      </p>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}
