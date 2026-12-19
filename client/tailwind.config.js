import { theme } from './src/theme.js';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: theme.yellow, dark: theme.yellowHover, pressed: theme.yellowPressed },
        ink: { DEFAULT: theme.ink, soft: theme.grey },
        mist: theme.mist,
        paper: theme.paper,
        surface: theme.surface,
        line: theme.line,
        photoWall: theme.photoWall,
        error: theme.error,
        success: theme.success,
      },
      fontFamily: {
        sans: ['Rubik', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
        display: ['Anton', 'Impact', '"Arial Narrow"', '"Anton Fallback"', 'sans-serif'],
      },
      fontSize: {
        xs: ['0.8125rem', '1.4'],
        '2xl': ['1.5rem', '1.2'],
        '3xl': ['1.75rem', '1.15'],
        '4xl': ['2.25rem', '1.1'],
        '5xl': ['2.75rem', '1.1'],
        '6xl': ['3.5rem', '1.08'],
      },
      boxShadow: {
        card: '0 1px 2px rgb(17 17 17 / .05), 0 4px 16px -6px rgb(17 17 17 / .10)',
        // The large print on the Custom Print page
        print: '0 0 0 1px rgb(17 17 17 / .05), 0 2px 4px rgb(17 17 17 / .12), 0 22px 44px -14px rgb(17 17 17 / .38)',
        // A sheet of paper resting on a wall: a tight contact shadow plus a soft one below.
        paper: '0 0 0 1px rgb(17 17 17 / .04), 0 1px 2px rgb(17 17 17 / .10), 0 10px 20px -8px rgb(17 17 17 / .22)',
        // No shadow at rest. Cards lift on hover with a soft one
        hard: 'none',
        'hard-sm': 'none',
        lift: '0 8px 24px rgb(0 0 0 / .08)',
      },
      aspectRatio: { a4: '1 / 1.414' },
      maxWidth: { page: '82.5rem' }, // 1320px
      minWidth: { 5: '1.25rem' },
      // The same curve and times as src/utils/motion.js. Only transform and opacity move.
      keyframes: {
        fade: { from: { opacity: 0 } },
        slide: { from: { transform: 'translateX(100%)' } },
        sheet: { from: { transform: 'translateY(100%)' } },
        rise: { from: { opacity: 0, transform: 'translateY(8px)' } },
        pop: { from: { opacity: 0, transform: 'scale(.6)' } },
        fill: { from: { transform: 'scaleX(0)' } },
        shake: { '20%, 60%': { transform: 'translateX(-5px)' }, '40%, 80%': { transform: 'translateX(5px)' } },
        drop: { '0%': { opacity: 0, transform: 'translateY(-14%) scale(1.06)' }, '70%': { opacity: 1, transform: 'translateY(1.5%) scale(.995)' }, '100%': { transform: 'none' } },
        grow: { from: { transform: 'scaleX(0)' } },
        growY: { from: { transform: 'scaleY(0)' } },
      },
      animation: {
        fade: 'fade .2s cubic-bezier(.2,.8,.2,1)', slide: 'slide .3s cubic-bezier(.2,.8,.2,1)', rise: 'rise .3s cubic-bezier(.2,.8,.2,1)', sheet: 'sheet .3s cubic-bezier(.2,.8,.2,1)',
        pop: 'pop .25s cubic-bezier(.2,.8,.2,1)', fill: 'fill .4s cubic-bezier(.2,.8,.2,1)', shake: 'shake .35s ease-in-out',
        drop: 'drop .32s cubic-bezier(.2,.8,.2,1)', grow: 'grow .35s cubic-bezier(.2,.8,.2,1)', growY: 'growY .35s cubic-bezier(.2,.8,.2,1)',
      },
      transitionTimingFunction: { DEFAULT: 'cubic-bezier(.2,.8,.2,1)' },
    },
  },
  plugins: [],
};
