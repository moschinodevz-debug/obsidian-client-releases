/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          bg: '#040307',
          surface: '#08060F',
          card: '#0C0916',
          elevated: '#130E24',
          violet: '#7C3AED',
          purple: '#9333EA',
          amethyst: '#A855F7',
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
        'lunar-gradient': 'linear-gradient(135deg, #6D28D9 0%, #7C3AED 50%, #9333EA 100%)',
        'lunar-gradient-hover': 'linear-gradient(135deg, #7C3AED 0%, #8B5CF6 50%, #A855F7 100%)',
        'obsidian-radial':
          'radial-gradient(ellipse at 18% 0%, rgba(124, 58, 237, 0.20) 0%, transparent 52%), radial-gradient(ellipse at 85% 95%, rgba(147, 51, 234, 0.16) 0%, transparent 52%)'
      },
      boxShadow: {
        lunar:
          '0 14px 36px -8px rgba(109, 40, 217, 0.52), 0 0 48px -12px rgba(168, 85, 247, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.28)',
        'lunar-sm':
          '0 6px 20px -4px rgba(124, 58, 237, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.24)',
        glass:
          '0 18px 44px -12px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.15), inset 0 -1px 0 rgba(139, 92, 246, 0.14)',
        card:
          '0 18px 44px -12px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.15), inset 0 -1px 0 rgba(139, 92, 246, 0.14)'
      },
      animation: {
        shimmer: 'shimmer 2.8s ease-in-out infinite',
        'chroma-flow': 'chromaFlow 4s linear infinite',
        'pulse-soft': 'pulseSoft 2.2s ease-in-out infinite'
      },
      keyframes: {
        shimmer: {
          '0%': { transform: 'translateX(-140%) skewX(-20deg)' },
          '100%': { transform: 'translateX(260%) skewX(-20deg)' }
        },
        chromaFlow: {
          '0%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
          '100%': { backgroundPosition: '0% 50%' }
        },
        pulseSoft: {
          '0%, 100%': { opacity: '0.72' },
          '50%': { opacity: '1' }
        }
      }
    }
  },
  plugins: []
}
