/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          bg: '#070510',
          card: '#130B24',
          elevated: '#1B1033',
          violet: '#7C3AED',
          purple: '#9333EA',
          lavender: '#C084FC',
          cyan: '#A855F7',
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
        'lunar-gradient': 'linear-gradient(135deg, #7C3AED 0%, #9333EA 52%, #C084FC 100%)',
        'lunar-gradient-hover': 'linear-gradient(135deg, #8B5CF6 0%, #A855F7 52%, #D8B4FE 100%)',
        'obsidian-radial':
          'radial-gradient(ellipse at 18% 0%, rgba(147, 51, 234, 0.24) 0%, transparent 55%), radial-gradient(ellipse at 85% 92%, rgba(124, 58, 237, 0.20) 0%, transparent 55%)'
      },
      boxShadow: {
        lunar:
          '0 10px 34px rgba(124, 58, 237, 0.42), 0 0 54px rgba(168, 85, 247, 0.22), inset 0 1px 0 rgba(243, 232, 255, 0.28)',
        'lunar-sm':
          '0 4px 18px rgba(147, 51, 234, 0.34), inset 0 1px 0 rgba(243, 232, 255, 0.22)',
        card:
          '0 10px 36px rgba(4, 2, 12, 0.55), inset 0 1px 0 rgba(243, 232, 255, 0.14)'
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
