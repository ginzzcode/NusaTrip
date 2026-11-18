/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Charcoal / Ivory / Amber. The token names below are role-based, so
        // existing component classes keep working after the theme swap.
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
        sand: 'rgb(var(--color-subtle) / <alpha-value>)',
        shell: 'rgb(var(--color-paper) / <alpha-value>)',
        ink: 'rgb(var(--color-navy) / <alpha-value>)',
        graphite: 'rgb(var(--color-body) / <alpha-value>)',
        deep: 'rgb(var(--color-navy) / <alpha-value>)',
        lagoon: 'rgb(var(--color-ocean) / <alpha-value>)',
        clay: 'rgb(var(--color-sky) / <alpha-value>)',
        gold: 'rgb(var(--color-ocean) / <alpha-value>)',
        charcoal: {
          DEFAULT: 'rgb(var(--color-canvas) / <alpha-value>)',
          surface: 'rgb(var(--color-paper) / <alpha-value>)',
          subtle: 'rgb(var(--color-subtle) / <alpha-value>)',
        },
        ivory: {
          DEFAULT: 'rgb(var(--color-navy) / <alpha-value>)',
          muted: 'rgb(var(--color-body) / <alpha-value>)',
          faint: 'rgb(var(--color-muted) / <alpha-value>)',
        },
      },
      fontFamily: {
        display: ['"DM Serif Display"', 'Fraunces', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'Karla', 'Segoe UI', 'sans-serif'],
      },
      spacing: {
        section: '5.5rem',
      },
      maxWidth: {
        shell: '1200px',
      },
      // Radius bertingkat sesuai ukuran dan fungsi elemen, bukan satu nilai rata.
      borderRadius: {
        control: '0.625rem', // 10px, kontrol kecil
        btn: '0.75rem', // 12px, tombol dan input
        input: '0.875rem', // 14px, kolom isian besar
        card: '1.25rem', // 20px, kartu destinasi
        panel: '1.5rem', // 24px, panel dan modal
        hero: '1.75rem', // 28px, gambar utama
        pill: '9999px',
      },
      boxShadow: {
        hair: 'var(--shadow-hair)',
        soft: 'var(--shadow-soft)',
        lift: 'var(--shadow-lift)',
        panel: 'var(--shadow-panel)',
        inset: 'inset 0 1px 0 rgba(253, 251, 247, 0.06)',
      },
      transitionTimingFunction: {
        // Kurva natural ala macOS: cepat di awal, halus mengerem.
        natural: 'cubic-bezier(0.32, 0.72, 0, 1)',
        smooth: 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
      transitionDuration: {
        180: '180ms',
        220: '220ms',
        260: '260ms',
        300: '300ms',
      },
      keyframes: {
        drift: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        rise: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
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
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        'float-1': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        'float-2': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(6px)' },
        },
        'glow-pulse': {
          '0%, 100%': { opacity: '0.7', transform: 'scale(1)' },
          '50%': { opacity: '0.95', transform: 'scale(1.06)' },
        },
      },
      animation: {
        drift: 'drift 42s linear infinite',
        rise: 'rise 0.4s ease-out both',
        sweep: 'sweep 1.4s ease-in-out infinite',
        'overlay-in': 'overlay-in 200ms cubic-bezier(0.32, 0.72, 0, 1) both',
        'sheet-in': 'sheet-in 260ms cubic-bezier(0.32, 0.72, 0, 1) both',
        'menu-in': 'menu-in 180ms cubic-bezier(0.32, 0.72, 0, 1) both',
        marquee: 'marquee 45s linear infinite',
        'float-1': 'float-1 6s ease-in-out infinite',
        'float-2': 'float-2 7.5s ease-in-out infinite',
        'glow-pulse': 'glow-pulse 10s ease-in-out infinite alternate',
      },
    },
  },
  plugins: [],
}
