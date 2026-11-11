import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { API, type CurrentUser } from '@neuroread/shared';
import { ApiRequestError, api } from './api.js';

interface AuthState {
  user: CurrentUser | null;
  /** True until the first /me call settles, so guards do not redirect too early. */
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    api<CurrentUser>(API.auth.me)
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch((error: unknown) => {
        // Not being signed in is the normal case on first load, not a failure.
        if (!(error instanceof ApiRequestError) || !error.isUnauthenticated) {
          console.error('Could not load the current user', error);
        }
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setUser(await api<CurrentUser>(API.auth.login, { method: 'POST', body: { email, password } }));
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    setUser(
      await api<CurrentUser>(API.auth.register, {
        method: 'POST',
        body: { name, email, password },
      }),
    );
  }, []);

  const signOut = useCallback(async () => {
    await api<void>(API.auth.logout, { method: 'POST' });
    setUser(null);
  }, []);

  const value = useMemo<AuthState>(
    () => ({ user, loading, signIn, signUp, signOut }),
    [user, loading, signIn, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
