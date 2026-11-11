import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiRequestError } from '../lib/api.js';
import { useAuth } from '../lib/auth.js';

export function LoginPage() {
  const { user, loading, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!loading && user) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from ?? '/dashboard'} replace />;
  }

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      await signIn(email, password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from ?? '/dashboard', { replace: true });
    } catch (cause) {
      setError(
        cause instanceof ApiRequestError
          ? cause.message
          : 'Something went wrong. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <main id="main" className="mx-auto max-w-[460px] px-4 py-12">
      <Link to="/" className="text-lg font-bold text-accent no-underline">
        NeuroRead AI
      </Link>

      <div className="card mt-8">
        <h1 className="text-2xl font-bold mb-1.5">Welcome back</h1>
        <p className="text-muted mb-6">Sign in to pick up where you left off.</p>

        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <div>
            <label htmlFor="email" className="field-label">
              Email address
            </label>
            <input
              id="email"
              type="email"
              className="input"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <div className="flex justify-between items-baseline gap-3 mb-1.5">
              <label htmlFor="password" className="field-label mb-0">
                Password
              </label>
              <Link to="/forgot-password" className="text-sm">
                Forgotten it?
              </Link>
            </div>
            <input
              id="password"
              type="password"
              className="input"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <p role="alert" className="alert alert-error">
              {error}
            </p>
          )}

          <button type="submit" className="btn" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="text-center text-sm mt-5">
          New here? <Link to="/signup">Create an account</Link>
        </p>
      </div>
    </main>
  );
}
