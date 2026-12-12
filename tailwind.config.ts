import type { Config } from 'tailwindcss';

// Atelier Paper design system (docs/design.md v2.0). Values are canonical;
// raw Tailwind palette utilities are banned by tests/unit/design-hygiene.test.ts.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        mist: '#F6F4EF',
        surface: '#FFFFFF',
        'surface-alt': '#FAF8F4',
        sunken: '#E9E5DB',
        ink: '#171614',
        quiet: '#6C685F',
        line: '#E0DCD2',
        'line-strong': '#C9C3B6',
        accent: '#1B438A',
        'accent-subtle': '#EDF2FA',
        success: '#1C6B42',
        'success-subtle': '#EBF5EF',
        warning: '#8E5B08',
        'warning-subtle': '#FBF4E4',
        danger: '#B22B22',
        'danger-subtle': '#FCEEEB',
        // Archival ink swatches rendered into signature PNGs (user content).
        'signature-charcoal': '#141413',
        'signature-fountain-blue': '#1B438A',
        'signature-navy': '#0F2544'
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'Inter', 'Segoe UI', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['Iowan Old Style', 'Palatino Linotype', 'Palatino', 'Georgia', 'serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace']
      },
      fontSize: {
        caption: ['11.5px', { lineHeight: '1.45', letterSpacing: '0.01em' }],
        body: ['13px', { lineHeight: '1.5' }],
        h2: ['15px', { lineHeight: '1.4', fontWeight: '600' }],
        h1: ['24px', { lineHeight: '1.2', fontWeight: '600', letterSpacing: '-0.015em' }],
        display: ['36px', { lineHeight: '1.15', fontWeight: '600', letterSpacing: '-0.02em' }],
        kicker: ['10.5px', { lineHeight: '1.4', fontWeight: '600', letterSpacing: '0.06em' }]
      },
      borderRadius: {
        sm: '5px',
        DEFAULT: '8px',
        md: '8px',
        lg: '12px'
      },
      boxShadow: {
        card: '0 1px 2px rgba(23, 22, 20, 0.04)',
        page: '0 2px 6px rgba(23, 22, 20, 0.08), 0 14px 32px rgba(23, 22, 20, 0.08)',
        modal: '0 10px 28px rgba(23, 22, 20, 0.16)'
      }
    }
  },
  plugins: []
} satisfies Config;
