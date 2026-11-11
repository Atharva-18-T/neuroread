import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { API } from '@neuroread/shared';
import { ApiRequestError, api } from '../lib/api.js';

/**
 * Open decision 6: no email is sent in v1. The request still works and still
 * creates a single-use token — the server logs the link for the developer to
 * pass on. The copy below says so rather than promising an email that will not
 * arrive.
 */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);

    try {
      await api(API.auth.forgotPassword, { method: 'POST', body: { email } });
    } catch {
      // Deliberately ignored: the same confirmation shows either way, so this
      // page cannot be used to test which email addresses are registered.
    } finally {
      setBusy(false);
      setSent(true);
    }
  };

  return (
    <main id="main" className="mx-auto max-w-[460px] px-4 py-12">
      <Link to="/" className="text-lg font-bold text-accent no-underline">
        NeuroRead AI
      </Link>

      <div className="card mt-8">
        <h1 className="text-2xl font-bold mb-2">Reset your password</h1>

        {sent ? (
          <>
            <p
              role="status"
              className="alert mb-5"
              style={{ borderColor: '#bfe0cd', background: '#eaf6ef' }}
            >
              If that email is registered, a reset link has been created. Check your inbox and your
              spam folder.
            </p>
            <p className="text-sm text-muted leading-relaxed mb-5">
              Email delivery is not switched on yet, so ask whoever is running this installation for
              your link.
            </p>
            <Link to="/login" className="btn btn-secondary">
              Back to sign in
            </Link>
          </>
        ) : (
          <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
            <p className="text-muted leading-relaxed">
              Enter the email you signed up with and we will create a link to choose a new password.
            </p>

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

            <button type="submit" className="btn" disabled={busy}>
              {busy ? 'Working…' : 'Send the reset link'}
            </button>

            <p className="text-center text-sm">
              <Link to="/login">Back to sign in</Link>
            </p>
          </form>
        )}
      </div>
    </main>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const mismatch = confirm.length > 0 && password !== confirm;
  const canSubmit = token !== '' && password.length >= 10 && !mismatch && !busy;

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;

    setBusy(true);
    setError(null);

    try {
      await api(API.auth.resetPassword, { method: 'POST', body: { token, password } });
      navigate('/dashboard', { replace: true });
    } catch (cause) {
      setError(
        cause instanceof ApiRequestError
          ? cause.message
          : 'Something went wrong. Please try again.',
      );
      setBusy(false);
    }
  };

  return (
    <main id="main" className="mx-auto max-w-[460px] px-4 py-12">
      <Link to="/" className="text-lg font-bold text-accent no-underline">
        NeuroRead AI
      </Link>

      <div className="card mt-8">
        <h1 className="text-2xl font-bold mb-2">Choose a new password</h1>

        {token === '' ? (
          <>
            <p role="alert" className="alert alert-error mb-5">
              This link is missing its token, so we cannot tell which account to change.
            </p>
            <Link to="/forgot-password" className="btn btn-secondary">
              Request a new link
            </Link>
          </>
        ) : (
          <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
            <div>
              <label htmlFor="password" className="field-label">
                New password
              </label>
              <input
                id="password"
                type="password"
                className="input"
                autoComplete="new-password"
                required
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <p className="field-hint">At least 10 characters.</p>
            </div>

            <div>
              <label htmlFor="confirm" className="field-label">
                Type it again
              </label>
              <input
                id="confirm"
                type="password"
                className="input"
                autoComplete="new-password"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
              {mismatch && <p className="field-hint">Those two do not match yet.</p>}
            </div>

            {error && (
              <p role="alert" className="alert alert-error">
                {error}
              </p>
            )}

            <button type="submit" className="btn" disabled={!canSubmit}>
              {busy ? 'Saving…' : 'Save and sign in'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
