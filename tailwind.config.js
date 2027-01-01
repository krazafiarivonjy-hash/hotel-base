/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'monospace']
      },
      colors: {
        paper: {
          50: '#fcf9f2',
          100: '#f6f1e8',
          200: '#ede3cf',
          300: '#ddceac'
        },
        ink: {
          100: '#e2d9c4',
          200: '#cbc0aa',
          300: '#a89a82',
          400: '#8a7d68',
          500: '#6b6054',
          600: '#4a4238',
          700: '#322b22',
          800: '#241f18',
          900: '#1a1612',
          950: '#100d0a'
        },
        // Mazava emerald — primaire vif hérité de l'identité Mazava
        emerald: {
          50:  '#e6f7ee',
          100: '#c3ebd4',
          200: '#8ed8ac',
          300: '#54c382',
          400: '#20b061',
          500: '#00a853',
          600: '#00843d',
          700: '#006b31',
          800: '#004f23',
          900: '#003317',
          950: '#001d0c'
        },
        brand: {
          50:  '#e6f7ee',
          100: '#c3ebd4',
          500: '#00a853',
          600: '#00843d',
          700: '#006b31'
        },
        // Mazava red — danger + accent orange-rouge
        red: {
          50:  '#fef0ef',
          100: '#fddad8',
          200: '#fbb4af',
          300: '#f87f77',
          400: '#fb5d54',
          500: '#f9423a',
          600: '#e02820',
          700: '#b31f19',
          800: '#8a1813',
          900: '#5c100d',
          950: '#330806'
        },
        sage: {
          50:  '#eff3ee',
          100: '#d9e2d5',
          300: '#97b194',
          500: '#4f7a5c',
          600: '#3c5f46',
          700: '#2e4a37'
        },
        dusk: {
          50:  '#eef0f4',
          100: '#d7dde6',
          300: '#8a9aaf',
          500: '#5b6f8a',
          600: '#455571',
          700: '#334158'
        }
      }
    }
  },
  plugins: []
};
