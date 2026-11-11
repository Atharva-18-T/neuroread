import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell.js';
import { RequireAuth } from './components/RequireAuth.js';
import { AuthProvider, useAuth } from './lib/auth.js';
import { usePreferences } from './lib/preferences.js';
import { AboutPage } from './pages/AboutPage.js';
import { AccountSettingsPage } from './pages/AccountSettingsPage.js';
import { DashboardPage } from './pages/DashboardPage.js';
import { ImportPage } from './pages/ImportPage.js';
import { LandingPage } from './pages/LandingPage.js';
import { LibraryPage } from './pages/LibraryPage.js';
import { LoginPage } from './pages/LoginPage.js';
import { NotFoundPage } from './pages/NotFoundPage.js';
import { ForgotPasswordPage, ResetPasswordPage } from './pages/PasswordPages.js';
import { PracticePage } from './pages/PracticePage.js';
import { ProgressPage } from './pages/ProgressPage.js';
import { ReaderPage } from './pages/ReaderPage.js';
import { ReadingSettingsPage } from './pages/ReadingSettingsPage.js';
import { SignupPage } from './pages/SignupPage.js';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A 401 is an answer, not a failure worth retrying.
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
});

/** Loads the signed-in reader's presentation settings once, and applies them. */
function PreferencesLoader() {
  const { user, loading } = useAuth();
  const load = usePreferences((state) => state.load);

  useEffect(() => {
    if (!loading) void load();
  }, [loading, user?.id, load]);

  return null;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <PreferencesLoader />
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/about" element={<AboutPage />} />

            {/* Private routes share the application shell. */}
            <Route
              element={
                <RequireAuth>
                  <AppShell />
                </RequireAuth>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/library" element={<LibraryPage />} />
              <Route path="/import" element={<ImportPage />} />
              <Route path="/reader/:documentId" element={<ReaderPage />} />
              <Route path="/practice" element={<PracticePage />} />
              <Route path="/progress" element={<ProgressPage />} />
              <Route path="/settings/reading" element={<ReadingSettingsPage />} />
              <Route path="/settings/account" element={<AccountSettingsPage />} />
            </Route>

            <Route path="/reader" element={<Navigate to="/library" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
