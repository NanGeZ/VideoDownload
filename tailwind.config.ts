import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#1F3D2B',
          deep: '#14291C',
          moss: '#3E6B4A',
          mist: '#E3EBE1',
        },
        maple: {
          DEFAULT: '#B23A2E',
          bright: '#C8553D',
          blush: '#F3E2DC',
        },
        cream: {
          DEFAULT: '#F7F3EA',
          paper: '#FDFBF6',
        },
        warm: {
          DEFAULT: '#EDE7DB',
          line: '#D8CFBE',
        },
        ink: {
          DEFAULT: '#2A2E28',
          soft: '#5A6157',
          faint: '#8A9083',
        },
        gold: '#C9A24B',
      },
      fontFamily: {
        display: ['"Songti SC"', '"STSong"', '"Noto Serif SC"', '"Source Han Serif SC"', 'Georgia', 'serif'],
        body: ['"PingFang SC"', '"HarmonyOS Sans SC"', '"Microsoft YaHei"', 'system-ui', 'sans-serif'],
      },
      letterSpacing: {
        label: '0.22em',
      },
      maxWidth: {
        site: '1200px',
        prose: '760px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(42, 46, 40, 0.06), 0 8px 24px -16px rgba(42, 46, 40, 0.18)',
        lift: '0 2px 4px rgba(42, 46, 40, 0.08), 0 18px 40px -20px rgba(42, 46, 40, 0.28)',
      },
      keyframes: {
        rise: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fade: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        grow: {
          '0%': { transform: 'scaleX(0)' },
          '100%': { transform: 'scaleX(1)' },
        },
      },
      animation: {
        rise: 'rise 0.7s cubic-bezier(0.22, 1, 0.36, 1) both',
        fade: 'fade 0.9s ease both',
        grow: 'grow 0.35s ease both',
      },
    },
  },
  plugins: [],
};

export default config;
