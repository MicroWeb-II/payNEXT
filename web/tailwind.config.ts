import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          primary: 'var(--brand-primary)',
          button: 'var(--brand-button)',
          hover: 'var(--brand-hover)',
          tint: 'var(--brand-tint)',
          border: 'var(--brand-border)',
        },
        canvas: 'var(--canvas)',
        surface: 'var(--surface)',
        ink: {
          DEFAULT: 'var(--ink)',
          secondary: 'var(--ink-secondary)',
          muted: 'var(--ink-muted)',
        },
        hairline: 'var(--hairline)',
        success: {
          DEFAULT: 'var(--success)',
          text: 'var(--success-text)',
        },
        warning: 'var(--warning)',
        error: 'var(--error)',
        dark: {
          surface: 'var(--dark-surface)',
          container: 'var(--dark-surface-container)',
          'on-surface': 'var(--dark-on-surface)',
          'on-surface-variant': 'var(--dark-on-surface-variant)',
          outline: 'var(--dark-outline)',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'sans-serif',
        ],
      },
      borderRadius: {
        button: '12px',
        card: '20px',
        pill: '999px',
      },
      spacing: {
        'space-1': '4px',
        'space-2': '8px',
        'space-3': '12px',
        'space-4': '16px',
        'space-5': '20px',
        'space-6': '24px',
        'space-8': '32px',
        'space-10': '40px',
        'space-12': '48px',
        'space-16': '64px',
        'space-20': '80px',
        'space-24': '96px',
        'space-32': '128px',
      },
      fontSize: {
        display: ['clamp(2.5rem, 5vw, 4rem)', { lineHeight: '1.08', letterSpacing: '-0.03em' }],
        'h1-auth': [
          'clamp(1.75rem, 3vw, 2.25rem)',
          { lineHeight: '1.15', letterSpacing: '-0.025em' },
        ],
        'h2-section': [
          'clamp(2rem, 3.5vw, 2.75rem)',
          { lineHeight: '1.12', letterSpacing: '-0.025em' },
        ],
        'h3-card': ['1.25rem', { lineHeight: '1.3', letterSpacing: '-0.015em' }],
        'body-lg': ['1.125rem', { lineHeight: '1.6' }],
        'body-sm': ['0.875rem', { lineHeight: '1.5' }],
        caption: ['0.75rem', { lineHeight: '1.4', letterSpacing: '0.01em' }],
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px -8px rgba(15, 23, 42, 0.06)',
        'card-hover':
          '0 4px 12px rgba(15, 23, 42, 0.06), 0 16px 40px -12px rgba(59, 91, 219, 0.14)',
        float: '0 20px 50px -20px rgba(15, 23, 42, 0.16), 0 4px 12px rgba(74, 108, 247, 0.08)',
      },
      transitionDuration: {
        fast: '150ms',
        base: '240ms',
        slow: '450ms',
      },
      transitionTimingFunction: {
        standard: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      keyframes: {
        ticker: {
          '0%': { transform: 'translateY(0)' },
          '100%': { transform: 'translateY(-50%)' },
        },
        'row-in': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        ticker: 'ticker 22s linear infinite',
        'row-in': 'row-in 320ms cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
};

export default config;
