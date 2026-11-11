import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API } from '@neuroread/shared';
import { ApiRequestError, api } from '../lib/api.js';
import { useAuth } from '../lib/auth.js';

export function AccountSettingsPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage(null);

    try {
      await api(API.auth.changePassword, {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setMessage({
        tone: 'good',
        text: 'Password changed. Anywhere else you were signed in has been signed out.',
      });
    } catch (cause) {
      setMessage({
        tone: 'bad',
        text: cause instanceof ApiRequestError ? cause.message : 'That did not work. Try again.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-[760px]">
      <h1 className="text-3xl font-bold mb-7">Account and privacy</h1>

      <section aria-labelledby="you-heading" className="card mb-5">
        <h2 id="you-heading" className="text-lg font-semibold mb-4">
          Your details
        </h2>
        <dl className="grid gap-3 sm:grid-cols-2 m-0">
          <div>
            <dt className="text-sm text-muted">Name</dt>
            <dd className="m-0 font-semibold">{user?.name}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Email</dt>
            <dd className="m-0 font-semibold">{user?.email}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="password-heading" className="card mb-5">
        <h2 id="password-heading" className="text-lg font-semibold mb-4">
          Change your password
        </h2>

        <form onSubmit={changePassword} className="flex flex-wrap gap-4 items-end" noValidate>
          <div className="flex-[1_1_240px] min-w-0">
            <label htmlFor="current" className="field-label">
              Current password
            </label>
            <input
              id="current"
              type="password"
              className="input"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </div>
          <div className="flex-[1_1_240px] min-w-0">
            <label htmlFor="new" className="field-label">
              New password
            </label>
            <input
              id="new"
              type="password"
              className="input"
              autoComplete="new-password"
              minLength={10}
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-secondary" disabled={busy}>
            {busy ? 'Saving…' : 'Change password'}
          </button>
        </form>

        <p className="field-hint">
          At least 10 characters. Changing it signs you out everywhere else.
        </p>

        {message && (
          <p
            role={message.tone === 'bad' ? 'alert' : 'status'}
            className={`alert mt-4 ${message.tone === 'bad' ? 'alert-error' : ''}`}
            style={
              message.tone === 'good'
                ? { borderColor: '#bfe0cd', background: '#eaf6ef', color: '#14181c' }
                : undefined
            }
          >
            {message.text}
          </p>
        )}
      </section>

      <section aria-labelledby="data-heading" className="card mb-5">
        <h2 id="data-heading" className="text-lg font-semibold mb-3">
          Your data
        </h2>
        <p className="leading-relaxed text-muted mb-4">
          We keep the text of your documents, your reading settings, where you got to in each one,
          and your practice results. We never keep the files you add &mdash; those are read in your
          browser and thrown away.
        </p>
        <p className="leading-relaxed text-muted m-0">
          When you ask for a simpler version or a summary, only the passage you selected is sent to
          the AI service that is configured. Nothing about who you are goes with it.
        </p>
      </section>

      <section aria-labelledby="signout-heading" className="card">
        <h2 id="signout-heading" className="text-lg font-semibold mb-3">
          Sign out
        </h2>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={async () => {
            await signOut();
            navigate('/', { replace: true });
          }}
        >
          Sign out of this browser
        </button>
      </section>
    </div>
  );
}
