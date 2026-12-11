import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: {
          50: '#FBF6EE',
          100: '#F4EADA'
        },
        terracotta: {
          500: '#C4572F',
          600: '#A8451F'
        },
        cocoa: {
          700: '#5C3D2E',
          900: '#3B2418'
        },
        sage: {
          100: '#E3EAD9',
          500: '#7C9473'
        },
        honey: {
          400: '#E0A33A'
        },
        berry: {
          600: '#9E2F3F'
        },
        line: '#E2D5C0'
      },
      fontFamily: {
        serif: ['Fraunces', 'Georgia', 'serif'],
        sans: ['DM Sans', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        warm: '0 2px 12px rgba(59, 36, 24, 0.08)',
        warmLg: '0 8px 28px rgba(59, 36, 24, 0.12)'
      },
      borderRadius: {
        card: '12px',
        control: '10px'
      }
    }
  },
  plugins: []
};

export default config;
