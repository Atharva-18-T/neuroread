import { useCallback, useEffect, useState } from 'react';

/**
 * Light or dark for the application chrome.
 *
 * Separate from the reading theme, which lives in the reader's saved
 * preferences and only governs the surface they read on. This is a per-device
 * display choice, so it stays in this browser rather than following the
 * account around — someone may well want dark on a phone at night and light
 * on a desktop in daylight.
 *
 * Light is the default. The application used to follow the operating system,
 * which handed a dark reading tool to anyone whose computer happened to be set
 * that way.
 */

export type AppTheme = 'light' | 'dark';

const STORAGE_KEY = 'neuroread.appTheme';

export function applyAppTheme(theme: AppTheme): void {
  if (typeof document === 'undefined') return;

  if (theme === 'dark') {
    document.documentElement.setAttribute('data-ui-theme', 'dark');
  } else {
    document.documentElement.removeAttribute('data-ui-theme');
  }
}

export function readStoredTheme(): AppTheme {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    // Private browsing, or storage blocked. Light is the right fallback.
    return 'light';
  }
}

export function useAppTheme(): { theme: AppTheme; toggle: () => void } {
  const [theme, setTheme] = useState<AppTheme>(readStoredTheme);

  useEffect(() => {
    applyAppTheme(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Not being able to remember the choice should not break setting it.
    }
  }, [theme]);

  const toggle = useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  }, []);

  return { theme, toggle };
}
