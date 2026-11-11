import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App.js';
import { applyAppTheme, readStoredTheme } from './lib/app-theme.js';

// Applied before the first render, so a reader who chose dark never sees a
// flash of light first.
applyAppTheme(readStoredTheme());

const container = document.getElementById('root');
if (!container) throw new Error('Root element #root not found');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

/**
 * Offline support (E6). Registered only for the built app: in development a
 * service worker caches the very files that are changing, which makes edits
 * appear not to take.
 */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      // Offline is an enhancement; failing to register it is not worth
      // interrupting anyone over.
      console.warn('Offline support is unavailable', error);
    });
  });
}
