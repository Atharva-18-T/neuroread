import type { Config } from 'tailwindcss';

/**
 * Tailwind reads the design tokens rather than redefining them, so
 * tokens.css stays the single source of truth and a runtime preference
 * change flows through utilities too.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['class', ':root[data-ui-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--nr-bg)',
        surface: 'var(--nr-surface)',
        'surface-raised': 'var(--nr-surface-raised)',
        border: 'var(--nr-border)',
        ink: 'var(--nr-text)',
        muted: 'var(--nr-text-muted)',
        accent: 'var(--nr-accent)',
        'accent-contrast': 'var(--nr-accent-contrast)',
        focus: 'var(--nr-focus)',
        success: 'var(--nr-success)',
        warning: 'var(--nr-warning)',
        danger: 'var(--nr-danger)',
        'reader-fg': 'var(--reader-fg)',
        'reader-bg': 'var(--reader-bg)',
      },
      fontFamily: {
        ui: 'var(--nr-font-ui)',
        reader: 'var(--reader-font-family)',
      },
      fontSize: {
        xs: 'var(--nr-text-xs)',
        sm: 'var(--nr-text-sm)',
        base: 'var(--nr-text-base)',
        lg: 'var(--nr-text-lg)',
        xl: 'var(--nr-text-xl)',
        '2xl': 'var(--nr-text-2xl)',
        '3xl': 'var(--nr-text-3xl)',
        '4xl': 'var(--nr-text-4xl)',
      },
      borderRadius: {
        sm: 'var(--nr-radius-sm)',
        md: 'var(--nr-radius-md)',
        lg: 'var(--nr-radius-lg)',
        full: 'var(--nr-radius-full)',
      },
      boxShadow: {
        sm: 'var(--nr-shadow-sm)',
        md: 'var(--nr-shadow-md)',
      },
      minHeight: {
        touch: 'var(--nr-touch-min)',
      },
      minWidth: {
        touch: 'var(--nr-touch-min)',
      },
      maxWidth: {
        reader: 'var(--reader-width)',
      },
    },
  },
  plugins: [],
} satisfies Config;
