/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          bg: '#090A0F',
          card: '#12141D',
          elevated: '#181B27',
          violet: '#7C3AED',
          cyan: '#06B6D4',
          emerald: '#10B981',
          amber: '#F59E0B',
          rose: '#F43F5E'
        }
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace']
      },
      backgroundImage: {
        'lunar-gradient': 'linear-gradient(135deg, #7C3AED 0%, #06B6D4 100%)',
        'lunar-gradient-hover': 'linear-gradient(135deg, #8B5CF6 0%, #22D3EE 100%)',
        'obsidian-radial': 'radial-gradient(ellipse at 20% 0%, rgba(124, 58, 237, 0.16) 0%, transparent 55%), radial-gradient(ellipse at 85% 90%, rgba(6, 182, 212, 0.12) 0%, transparent 55%)'
      },
      boxShadow: {
        lunar: '0 0 24px rgba(124, 58, 237, 0.35), 0 0 48px rgba(6, 182, 212, 0.15)',
        'lunar-sm': '0 0 14px rgba(124, 58, 237, 0.28)',
        card: '0 8px 32px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06)'
      },
      animation: {
        shimmer: 'shimmer 2.4s linear infinite',
        'chroma-flow': 'chromaFlow 4s linear infinite',
        'pulse-soft': 'pulseSoft 2.2s ease-in-out infinite'
      },
      keyframes: {
        shimmer: {
          '0%': { transform: 'translateX(-120%) skewX(-20deg)' },
          '100%': { transform: 'translateX(240%) skewX(-20deg)' }
        },
        chromaFlow: {
          '0%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
          '100%': { backgroundPosition: '0% 50%' }
        },
        pulseSoft: {
          '0%, 100%': { opacity: '0.75' },
          '50%': { opacity: '1' }
        }
      }
    }
  },
  plugins: []
}
