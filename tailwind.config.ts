import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Lúdicas + Sombra 3D
        'sun-yellow': '#FFD43B',
        'sun-yellow-shadow': '#E6B400',
        'bright-blue': '#339AF0',
        'bright-blue-shadow': '#1971C2',
        'joy-green': '#51CF66',
        'joy-green-shadow': '#2F9E44',
        'coral-orange': '#FF7B54',
        'coral-orange-shadow': '#D9480F',
        'party-purple': '#9775FA',
        'party-purple-shadow': '#6741D9',

        // Fundos
        'sky-top': '#E8F6FF',
        'cream-bottom': '#FFFDF5',
        'admin-bg': '#F8F9FA',

        // Semânticas
        primary: '#0062A1',
        'on-primary': '#FFFFFF',
        'primary-container': '#D1E4FF',
        'on-primary-container': '#001D35',
        secondary: '#2F9E44',
        'on-secondary': '#242424',
        'secondary-container': '#D3F9D8',
        'on-secondary-container': '#0B3D16',
        tertiary: '#D9480F',
        'on-tertiary': '#0D0D0D',
        'tertiary-container': '#FFE8CC',
        'on-tertiary-container': '#4A1803',

        // Superfícies & Bordas
        surface: '#FFFFFF',
        'on-surface': '#181C21',
        'surface-variant': '#EEF1F8',
        'on-surface-variant': '#43474D',
        'surface-container-low': '#F8F9FA',
        'surface-container': '#F1F3F5',
        outline: '#C3C6CE',
        'outline-variant': '#DFE2EA',

        // Feedback
        success: '#2F9E44',
        'on-success': '#242424',
        warning: '#E67700',
        'on-warning': '#2E2E2E',
        error: '#DE3730',
        'on-error': '#070707',
      },
      fontFamily: {
        display: ['"Fredoka"', 'sans-serif'],
        headline: ['"Fredoka"', 'sans-serif'],
        title: ['"Fredoka"', 'sans-serif'],
        label: ['"Fredoka"', 'sans-serif'],
        body: ['"Nunito"', 'sans-serif'],
      },
      fontSize: {
        'display-lg': [
          'clamp(1.5rem, 3.5vw, 2.75rem)',
          { lineHeight: '1.15', letterSpacing: '-0.01em', fontWeight: '700' },
        ],
        'headline-lg': [
          'clamp(1.5rem, 3vw, 2.25rem)',
          { lineHeight: '1.2', letterSpacing: '-0.01em', fontWeight: '700' },
        ],
        'headline-md': [
          'clamp(1.25rem, 2.2vw, 1.75rem)',
          { lineHeight: '1.25', letterSpacing: '0px', fontWeight: '600' },
        ],
        'title-lg': [
          'clamp(1.125rem, 2vw, 1.5rem)',
          { lineHeight: '1.25', letterSpacing: '0px', fontWeight: '600' },
        ],
        'title-md': [
          '18px',
          { lineHeight: '24px', letterSpacing: '0px', fontWeight: '700' },
        ],
        'body-lg': [
          '16px',
          { lineHeight: '24px', letterSpacing: '0px', fontWeight: '600' },
        ],
        'body-md': [
          '14px',
          { lineHeight: '20px', letterSpacing: '0px', fontWeight: '600' },
        ],
        'label-lg': [
          'clamp(0.95rem, 1.5vw, 1.125rem)',
          { lineHeight: '1.25', letterSpacing: '0px', fontWeight: '600' },
        ],
        'label-md': [
          '13px',
          { lineHeight: '18px', letterSpacing: '0.2px', fontWeight: '700' },
        ],
      },
      borderRadius: {
        sm: '12px',
        DEFAULT: '18px',
        md: '24px',
        lg: '28px',
        xl: '36px',
        full: '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '28px',
        section: '48px',
        'page-margin': '32px',
      },
      boxShadow: {
        tactile: '0 10px 24px rgba(24, 28, 33, 0.08)',
        draggable: '0 14px 28px rgba(24, 28, 33, 0.14)',
      },
      transitionDuration: {
        'state-change': '120ms',
        'surface-enter': '280ms',
        'surface-exit': '180ms',
      },
      transitionDelay: {
        'state-change': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'state-change': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'ease-in',
      },
      keyframes: {
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%': { transform: 'translateX(-8px) rotate(-1.5deg)' },
          '40%': { transform: 'translateX(8px) rotate(1.5deg)' },
          '60%': { transform: 'translateX(-5px) rotate(-1deg)' },
          '80%': { transform: 'translateX(5px) rotate(1deg)' },
        },
        'letter-bounce': {
          '0%, 100%': { transform: 'translateY(0)' },
          '40%': { transform: 'translateY(-0.35em)' },
          '70%': { transform: 'translateY(0.05em)' },
        },
        'star-pop': {
          '0%': { transform: 'scale(0.55) rotate(-16deg)' },
          '55%': { transform: 'scale(1.32) rotate(8deg)' },
          '80%': { transform: 'scale(0.92) rotate(-3deg)' },
          '100%': { transform: 'scale(1) rotate(0deg)' },
        },
      },
      animation: {
        shake: 'shake 360ms cubic-bezier(0.36, 0.07, 0.19, 0.97) both',
        'letter-bounce': 'letter-bounce 700ms ease-in-out infinite',
        'star-pop': 'star-pop 460ms cubic-bezier(0.34, 1.56, 0.64, 1) both',
      },
    },
  },
  plugins: [],
};

export default config;
