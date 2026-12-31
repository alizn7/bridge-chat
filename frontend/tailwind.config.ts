import type { Config } from 'tailwindcss';

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Vazirmatn Variable', 'Tahoma', 'sans-serif'],
        display: ['Lalezar', 'Vazirmatn Variable', 'Tahoma', 'sans-serif'],
      },
      colors: {
        canvas: token('canvas'),
        panel: token('panel'),
        field: token('field'),
        chat: token('chat'),
        line: token('line'),
        ink: token('ink'),
        muted: token('muted'),
        accent: token('accent'),
        selected: token('selected'),
        bubble: token('bubble'),
        own: token('own'),
        'own-ink': token('own-ink'),
        good: token('good'),
        coral: '#ff7253',
        'coral-ink': '#2b0c04',
        amber: '#ffc46b',
        teal: '#0d4f5b',
        lagoon: '#2b8a8c',
        online: '#2cc48e',
      },
      borderRadius: { panel: '28px', card: '26px' },
      keyframes: {
        rise: { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'none' } },
        fade: { from: { opacity: '0' }, to: { opacity: '1' } },
        dot: { '0%, 60%, 100%': { transform: 'none', opacity: '.35' }, '30%': { transform: 'translateY(-3px)', opacity: '1' } },
        flash: { '0%, 60%': { backgroundColor: 'rgb(255 196 107 / .45)' }, '100%': { backgroundColor: 'transparent' } },
      },
      animation: {
        rise: 'rise .22s ease-out both',
        fade: 'fade .18s ease-out both',
        dot: 'dot 1.2s infinite ease-in-out',
        flash: 'flash 1.8s ease-out both',
      },
    },
  },
  plugins: [],
};

export default config;
