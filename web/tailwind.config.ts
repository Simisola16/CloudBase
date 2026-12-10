import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/**/*.{ts,tsx}',
    '../ui/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        cb: {
          bg: '#08111F',
          surface: '#101D30',
          border: '#24344B',
          blue: '#3978F6',
          accent: '#55A6FF',
          muted: '#A8B3C5',
          lightBg: '#F7F9FC',
          lightText: '#111827',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
