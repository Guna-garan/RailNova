/** Colours come from CSS variables so the dark, light and high-contrast themes share one set of class names. */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        page: 'var(--c-page)',
        surface: 'var(--c-surface)',
        raised: 'var(--c-raised)',
        line: 'var(--c-line)',
        field: 'var(--c-field)',
        ink: 'var(--c-ink)',
        muted: 'var(--c-muted)',
        brand: 'var(--c-brand)',
        'brand-strong': 'var(--c-brand-strong)',
        'on-brand': 'var(--c-on-brand)',
        accent: 'var(--c-accent)',
        ok: 'var(--c-ok)',
        warn: 'var(--c-warn)',
        danger: 'var(--c-danger)',
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Manrope Variable"', 'Manrope', '"Inter Variable"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
