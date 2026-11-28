/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Role-based palette tokens mapped to Ebony / Old Lace / Café Noir / Coffee / Grullo / White
        canvas: 'rgb(var(--color-canvas) / <alpha-value>)',
        paper: 'rgb(var(--color-paper) / <alpha-value>)',
        subtle: 'rgb(var(--color-subtle) / <alpha-value>)',
        ice: 'rgb(var(--color-ice) / <alpha-value>)',
        line: 'rgb(var(--color-line) / <alpha-value>)',
        navy: 'rgb(var(--color-navy) / <alpha-value>)',
        body: 'rgb(var(--color-body) / <alpha-value>)',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
        ocean: 'rgb(var(--color-ocean) / <alpha-value>)',
        action: 'rgb(var(--color-action) / <alpha-value>)',
        'action-hover': 'rgb(var(--color-action-hover) / <alpha-value>)',
        sky: 'rgb(var(--color-sky) / <alpha-value>)',
        danger: 'rgb(var(--color-danger) / <alpha-value>)',
        'danger-soft': 'rgb(var(--color-danger-soft) / <alpha-value>)',
        success: 'rgb(var(--color-success) / <alpha-value>)',
        'success-soft': 'rgb(var(--color-success-soft) / <alpha-value>)',

        // Direct reference palette aliases
        ebony: {
          DEFAULT: '#546745',
          dark: '#3F4F33',
          light: '#677D56',
        },
        'old-lace': {
          DEFAULT: '#F7F6E3',
          deep: '#EAE6CE',
        },
        'cafe-noir': '#4E351E',
        coffee: '#6C5234',
        grullo: '#AFA386',

        // Legacy semantic aliases retained for compatibility
        sand: 'rgb(var(--color-subtle) / <alpha-value>)',
        shell: 'rgb(var(--color-paper) / <alpha-value>)',
        ink: 'rgb(var(--color-navy) / <alpha-value>)',
        graphite: 'rgb(var(--color-body) / <alpha-value>)',
        deep: 'rgb(var(--color-navy) / <alpha-value>)',
        lagoon: 'rgb(var(--color-ocean) / <alpha-value>)',
        clay: 'rgb(var(--color-sky) / <alpha-value>)',
        gold: 'rgb(var(--color-ocean) / <alpha-value>)',
        ivory: {
          DEFAULT: 'rgb(var(--color-navy) / <alpha-value>)',
          muted: 'rgb(var(--color-body) / <alpha-value>)',
          faint: 'rgb(var(--color-muted) / <alpha-value>)',
        },
      },
      fontFamily: {
        display: ['"Outfit"', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['"Outfit"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      spacing: {
        section: '5.5rem',
      },
      maxWidth: {
        shell: '1220px',
      },
      borderRadius: {
        control: '0.75rem',
        btn: '999px',
        input: '0.875rem',
        card: '1.375rem', // 22px
        panel: '1.75rem', // 28px
        hero: '1.75rem',
        shell: '2rem', // 32px
        pill: '9999px',
      },
      boxShadow: {
        hair: '0 2px 6px rgba(78, 53, 30, 0.06)',
        soft: 'var(--shadow-depth-rest)',
        lift: 'var(--shadow-depth-hover)',
        panel: 'var(--shadow-shell)',
        inset: 'inset 0 1.5px 0 rgba(255, 255, 255, 0.9)',
      },
      transitionTimingFunction: {
        natural: 'cubic-bezier(0.22, 1, 0.36, 1)',
        smooth: 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
      transitionDuration: {
        180: '180ms',
        220: '220ms',
        260: '260ms',
        300: '300ms',
      },
      keyframes: {
        rise: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        sweep: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
        'overlay-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'sheet-in': {
          '0%': { opacity: '0', transform: 'translateY(12px) scale(0.985)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'menu-in': {
          '0%': { opacity: '0', transform: 'translateY(-6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        rise: 'rise 0.3s ease-out both',
        sweep: 'sweep 1.4s ease-in-out infinite',
        'overlay-in': 'overlay-in 200ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'sheet-in': 'sheet-in 260ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'menu-in': 'menu-in 180ms cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
}
