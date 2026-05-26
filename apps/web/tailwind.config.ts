import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        board: '#DCB483',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      backgroundImage: {
        'radial-deep': 'radial-gradient(ellipse at top, #0f1a2e 0%, #080d18 70%)',
      },
    },
  },
  plugins: [],
} satisfies Config;
