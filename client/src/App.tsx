import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell.js';
import { RequireAuth } from './components/RequireAuth.js';
import { AuthProvider, useAuth } from './lib/auth.js';
import { usePreferences } from './lib/preferences.js';
import { DashboardPage } from './pages/DashboardPage.js';
import { ImportPage } from './pages/ImportPage.js';
import { LandingPage } from './pages/LandingPage.js';
import { LoginPage } from './pages/LoginPage.js';
import { MilestonePlaceholder } from './pages/MilestonePlaceholder.js';
import { NotFoundPage } from './pages/NotFoundPage.js';
import { ForgotPasswordPage, ResetPasswordPage } from './pages/PasswordPages.js';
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

            <Route
              path="/about"
              element={
                <main id="main" className="mx-auto max-w-[760px] px-4 py-12">
                  <MilestonePlaceholder
                    title="About NeuroRead AI"
                    milestone="M6"
                    summary="The non-clinical statement, the privacy explanation and the accessibility statement."
                    willInclude={[
                      'What this is, and what it is not',
                      'What happens to files you add, and what is sent to an AI service',
                      'What is kept, for how long, and how to delete it',
                      'The accessibility standard we are working to',
                    ]}
                  />
                </main>
              }
            />

            {/* Private routes share the application shell. */}
            <Route
              element={
                <RequireAuth>
                  <AppShell />
                </RequireAuth>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/import" element={<ImportPage />} />
              <Route path="/reader/:documentId" element={<ReaderPage />} />
              <Route path="/settings/reading" element={<ReadingSettingsPage />} />

              <Route
                path="/library"
                element={
                  <MilestonePlaceholder
                    title="My library"
                    milestone="M4"
                    summary="Everything you have added, in one place."
                    willInclude={[
                      'Search and sort across your documents',
                      'Reading grade and progress on each one',
                      'Rename, export and delete',
                    ]}
                  />
                }
              />
              <Route
                path="/practice"
                element={
                  <MilestonePlaceholder
                    title="Practice"
                    milestone="M5"
                    summary="Short exercises built from your own reading."
                    willInclude={[
                      'Words you found hard, returning on a schedule',
                      'Spot the word, syllables, spelling and comprehension',
                      'Questions written from a document in your library',
                    ]}
                  />
                }
              />
              <Route
                path="/progress"
                element={
                  <MilestonePlaceholder
                    title="Your progress"
                    milestone="M6"
                    summary="Only you can see this. Nothing here is shared with anyone."
                    willInclude={[
                      'Time spent reading, and how it changes',
                      'Your reading pace over time',
                      'How much simpler the simplified passages came out',
                    ]}
                  />
                }
              />
              <Route
                path="/settings/account"
                element={
                  <MilestonePlaceholder
                    title="Account and privacy"
                    milestone="M6"
                    summary="Your details, your consent choices and your data."
                    willInclude={[
                      'Change your name, email or password',
                      'Turn the AI features on or off',
                      'Download everything, or delete your account',
                    ]}
                  />
                }
              />
            </Route>

            <Route path="/reader" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
