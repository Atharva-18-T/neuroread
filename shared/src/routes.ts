/**
 * The 18 client routes and every API path, in one place.
 *
 * Section 4 of the plan is the human-readable version of this table; this file
 * is what the router, the navigation, the E2E tests and the screenshot script
 * all read, so the route list cannot drift from the documented screen map.
 */

export type RouteAccess = 'public' | 'private' | 'token';

export interface AppRoute {
  readonly id: string;
  readonly path: string;
  readonly title: string;
  readonly access: RouteAccess;
  /** Shown in the primary navigation when the user is signed in. */
  readonly inNav: boolean;
}

export const APP_ROUTES: readonly AppRoute[] = [
  { id: 'landing', path: '/', title: 'NeuroRead AI', access: 'public', inNav: false },
  { id: 'demo', path: '/demo', title: 'Try a sample', access: 'public', inNav: false },
  { id: 'signup', path: '/signup', title: 'Create account', access: 'public', inNav: false },
  { id: 'login', path: '/login', title: 'Sign in', access: 'public', inNav: false },
  {
    id: 'forgotPassword',
    path: '/forgot-password',
    title: 'Reset your password',
    access: 'public',
    inNav: false,
  },
  {
    id: 'resetPassword',
    path: '/reset-password',
    title: 'Choose a new password',
    access: 'token',
    inNav: false,
  },
  { id: 'dashboard', path: '/dashboard', title: 'Dashboard', access: 'private', inNav: true },
  {
    id: 'reader',
    path: '/reader/:documentId',
    title: 'Reader',
    access: 'private',
    inNav: false,
  },
  { id: 'library', path: '/library', title: 'My library', access: 'private', inNav: true },
  { id: 'import', path: '/import', title: 'Add reading', access: 'private', inNav: true },
  {
    id: 'importReview',
    path: '/import/review/:jobId',
    title: 'Check the text',
    access: 'private',
    inNav: false,
  },
  { id: 'practice', path: '/practice', title: 'Practice', access: 'private', inNav: true },
  {
    id: 'practiceSession',
    path: '/practice/session/:sessionId',
    title: 'Practice session',
    access: 'private',
    inNav: false,
  },
  { id: 'progress', path: '/progress', title: 'Progress', access: 'private', inNav: true },
  {
    id: 'readingSettings',
    path: '/settings/reading',
    title: 'Reading settings',
    access: 'private',
    inNav: true,
  },
  {
    id: 'accountSettings',
    path: '/settings/account',
    title: 'Account and privacy',
    access: 'private',
    inNav: false,
  },
  { id: 'about', path: '/about', title: 'About NeuroRead AI', access: 'public', inNav: false },
  { id: 'notFound', path: '*', title: 'Page not found', access: 'public', inNav: false },
];

export const API = {
  auth: {
    register: '/api/auth/register',
    login: '/api/auth/login',
    logout: '/api/auth/logout',
    me: '/api/auth/me',
    forgotPassword: '/api/auth/forgot-password',
    resetPassword: '/api/auth/reset-password',
    changePassword: '/api/auth/change-password',
  },
  preferences: '/api/preferences',
  documents: {
    list: '/api/documents',
    create: '/api/documents',
    byId: (id: string) => `/api/documents/${id}`,
    versions: (id: string) => `/api/documents/${id}/versions`,
  },
  annotations: {
    list: '/api/annotations',
    create: '/api/annotations',
    byId: (id: string) => `/api/annotations/${id}`,
  },
  ai: {
    simplify: '/api/ai/simplify',
    summarize: '/api/ai/summarize',
    explain: '/api/ai/explain',
    ask: '/api/ai/ask',
    generateQuestions: '/api/ai/generate-questions',
  },
  reading: {
    sessions: '/api/reading-sessions',
    sessionById: (id: string) => `/api/reading-sessions/${id}`,
    progress: (documentId: string) => `/api/progress/${documentId}`,
  },
  practice: {
    due: '/api/practice/due',
    sessions: '/api/practice/sessions',
    attempts: '/api/practice/attempts',
    exercises: '/api/practice/exercises',
  },
  analytics: {
    summary: '/api/analytics/summary',
    timeline: '/api/analytics/timeline',
    rewards: '/api/analytics/rewards',
  },
  health: '/api/health',
} as const;

export const routeById = (id: string): AppRoute => {
  const route = APP_ROUTES.find((r) => r.id === id);
  if (!route) throw new Error(`Unknown route id: ${id}`);
  return route;
};
