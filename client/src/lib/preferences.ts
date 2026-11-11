import { create } from 'zustand';
import { API, DEFAULT_READER_PREFERENCES, type ReaderPreferences } from '@neuroread/shared';
import { api } from './api.js';

/**
 * Reader preferences, applied by writing CSS custom properties on the root
 * element rather than by re-rendering the text. Moving a slider then costs one
 * style recalculation instead of rebuilding every word span — which matters,
 * because the text is the one thing on screen that must not flicker.
 */

const FONT_STACKS: Record<string, string> = {
  'Atkinson Hyperlegible': "'Atkinson Hyperlegible', Verdana, system-ui, sans-serif",
  Lexend: "'Lexend', system-ui, sans-serif",
  OpenDyslexic: "'OpenDyslexic', Verdana, system-ui, sans-serif",
  Verdana: 'Verdana, Geneva, system-ui, sans-serif',
  Georgia: "Georgia, 'Times New Roman', serif",
  'System default': 'system-ui, -apple-system, Segoe UI, sans-serif',
};

export function applyPreferences(prefs: ReaderPreferences, root: HTMLElement): void {
  const style = root.style;

  style.setProperty('--reader-font-family', FONT_STACKS[prefs.fontFamily] ?? FONT_STACKS.Verdana!);
  style.setProperty('--reader-font-size', `${prefs.fontSizePx}px`);
  style.setProperty('--reader-line-height', String(prefs.lineHeight));
  style.setProperty('--reader-letter-spacing', `${prefs.letterSpacingEm}em`);
  style.setProperty('--reader-word-spacing', `${prefs.wordSpacingEm}em`);
  style.setProperty('--reader-paragraph-spacing', `${prefs.paragraphSpacingPx}px`);
  style.setProperty('--reader-width', `${prefs.textWidthCh}ch`);
  style.setProperty('--reader-ruler-height', `${prefs.rulerHeightPx}px`);
  style.setProperty('--reader-ruler-opacity', String(prefs.rulerOpacity));
  style.setProperty('--reader-ruler-tint', prefs.rulerTint);

  // A named theme is applied through the attribute, so tokens.css owns its
  // colours. CUSTOM is the only case where the user's own values win.
  root.setAttribute('data-reader-theme', prefs.theme);
  if (prefs.theme === 'CUSTOM') {
    style.setProperty('--reader-fg', prefs.fgColor);
    style.setProperty('--reader-bg', prefs.bgColor);
  } else {
    style.removeProperty('--reader-fg');
    style.removeProperty('--reader-bg');
  }
}

interface PreferencesState {
  prefs: ReaderPreferences;
  loaded: boolean;
  saving: boolean;
  error: string | null;
  load: () => Promise<void>;
  /** Applies locally at once, then persists. A failed save is reported, not hidden. */
  update: (patch: Partial<ReaderPreferences>) => Promise<void>;
  reset: () => Promise<void>;
  /** Used for the signed-out demo reader, where nothing is persisted. */
  setLocal: (patch: Partial<ReaderPreferences>) => void;
}

function apply(prefs: ReaderPreferences): void {
  if (typeof document !== 'undefined') {
    applyPreferences(prefs, document.documentElement);
  }
}

export const usePreferences = create<PreferencesState>((set, get) => ({
  prefs: DEFAULT_READER_PREFERENCES,
  loaded: false,
  saving: false,
  error: null,

  load: async () => {
    try {
      const prefs = await api<ReaderPreferences>(API.preferences);
      apply(prefs);
      set({ prefs, loaded: true, error: null });
    } catch {
      // Signed out, or offline: the defaults are already applied and usable.
      apply(get().prefs);
      set({ loaded: true });
    }
  },

  update: async (patch) => {
    const previous = get().prefs;
    const next = { ...previous, ...patch };

    apply(next);
    set({ prefs: next, saving: true, error: null });

    try {
      const saved = await api<ReaderPreferences>(API.preferences, { method: 'PUT', body: patch });
      apply(saved);
      set({ prefs: saved, saving: false });
    } catch {
      // Keep what the reader chose on screen, but say it is not stored.
      set({
        saving: false,
        error: 'We could not save that setting. It will apply until you reload.',
      });
    }
  },

  reset: async () => {
    apply(DEFAULT_READER_PREFERENCES);
    set({ prefs: DEFAULT_READER_PREFERENCES, saving: true, error: null });

    try {
      const saved = await api<ReaderPreferences>(`${API.preferences}/reset`, { method: 'POST' });
      apply(saved);
      set({ prefs: saved, saving: false });
    } catch {
      set({ saving: false, error: 'We could not save that. It will apply until you reload.' });
    }
  },

  setLocal: (patch) => {
    const next = { ...get().prefs, ...patch };
    apply(next);
    set({ prefs: next });
  },
}));
