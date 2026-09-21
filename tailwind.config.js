/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Geist Sans"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"Geist Mono"', '"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        app: '#f9f8f6', // warm near-white
        surface: {
          DEFAULT: '#ffffff', // primary surface
          secondary: '#f3f2ef', // subtle warm gray
          hover: '#ecebe8', // subtle neutral tint hover
        },
        content: {
          DEFAULT: '#1a1a1a', // primary text near-black
          muted: '#6b6b6b', // secondary text muted gray
          tertiary: '#9e9e9e', // tertiary text lighter gray
        },
        border: {
          DEFAULT: 'rgba(0, 0, 0, 0.08)', // black 8% opacity
          strong: 'rgba(0, 0, 0, 0.12)',
        },
        semantic: {
          success: {
            DEFAULT: '#2a7c4f', // restrained green
            bg: '#eef8f2',
          },
          warning: {
            DEFAULT: '#a05e03', // restrained amber
            bg: '#fff9e6',
          },
          danger: {
            DEFAULT: '#c03535', // restrained red
            bg: '#fdefef',
          },
          info: {
            DEFAULT: '#2260a9', // restrained blue
            bg: '#f0f5fc',
          },
        }
      },
      spacing: {
        '2': '8px',
        '3': '12px',
        '4': '16px',
        '5': '20px',
        '6': '24px',
        '8': '32px',
        '10': '40px',
        '12': '48px',
        '16': '64px',
        '20': '80px',
      },
      borderRadius: {
        'md': '8px',
        'lg': '10px',
        'xl': '12px',
        '2xl': '16px',
      },
      boxShadow: {
        'sm': '0 1px 3px rgba(0, 0, 0, 0.05)',
        'md': '0 8px 24px rgba(0, 0, 0, 0.06)',
        'lg': '0 20px 50px rgba(0, 0, 0, 0.08)',
      },
      fontSize: {
        'display': ['36px', { lineHeight: '44px', fontWeight: '600' }],
        'page-title': ['30px', { lineHeight: '38px', fontWeight: '600' }],
        'section': ['18px', { lineHeight: '26px', fontWeight: '600' }],
        'body': ['14px', { lineHeight: '22px', fontWeight: '400' }],
        'small': ['13px', { lineHeight: '18px', fontWeight: '400' }],
        'metadata': ['12px', { lineHeight: '16px', fontWeight: '400' }],
      }
    },
  },
  plugins: [],
}
