import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ApiRequestError } from '../lib/api.js';
import { useAuth } from '../lib/auth.js';

const MIN_PASSWORD_LENGTH = 10;

export function SignupPage() {
  const { user, loading, signUp } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to="/dashboard" replace />;

  const tooShort = password.length > 0 && password.length < MIN_PASSWORD_LENGTH;

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (tooShort) return;

    setBusy(true);
    setError(null);

    try {
      await signUp(name, email, password);
      navigate('/dashboard', { replace: true });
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
    <main id="main" className="mx-auto max-w-[860px] px-4 py-12">
      <Link to="/" className="text-lg font-bold text-accent no-underline">
        NeuroRead AI
      </Link>

      <div className="mt-8 flex flex-wrap gap-6 items-start">
        <div className="card flex-[999_1_380px] min-w-0">
          <h1 className="text-2xl font-bold mb-1.5">Create your account</h1>
          <p className="text-muted mb-6">Free. Takes about a minute.</p>

          <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
            <div>
              <label htmlFor="name" className="field-label">
                Your name
              </label>
              <input
                id="name"
                type="text"
                className="input"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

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
              <p className="field-hint">
                Used to sign in and to recover your account. Nothing else.
              </p>
            </div>

            <div>
              <label htmlFor="password" className="field-label">
                Password
              </label>
              <input
                id="password"
                type="password"
                className="input"
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD_LENGTH}
                aria-describedby="password-hint"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <p id="password-hint" className="field-hint">
                {tooShort
                  ? `A few more characters — ${MIN_PASSWORD_LENGTH - password.length} to go.`
                  : 'At least 10 characters. A short sentence works well and is easier to remember.'}
              </p>
            </div>

            {error && (
              <p role="alert" className="alert alert-error">
                {error}
              </p>
            )}

            <button type="submit" className="btn" disabled={busy || tooShort}>
              {busy ? 'Creating your account…' : 'Create account'}
            </button>
          </form>

          <p className="text-center text-sm mt-5">
            Already have one? <Link to="/login">Sign in</Link>
          </p>
        </div>

        <div className="flex-[1_1_260px] min-w-0 flex flex-col gap-4">
          <div className="card">
            <h2 className="text-base font-semibold mb-3">What an account gives you</h2>
            <ul className="pl-5 list-disc text-sm leading-loose text-muted">
              <li>Your reading settings, remembered</li>
              <li>A library of your own documents</li>
              <li>Where you left off in each one</li>
              <li>Your own progress, visible only to you</li>
            </ul>
          </div>

          <div className="card">
            <h2 className="text-base font-semibold mb-2">Your documents</h2>
            <p className="text-sm leading-relaxed text-muted">
              Files you add are read in your browser and never uploaded &mdash; only the text is
              saved to your account. You can delete any of it, or your whole account, whenever you
              like.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
