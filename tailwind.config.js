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
        // Paper — warm cream surfaces (light mode)
        paper: {
          50: '#fcf9f2',
          100: '#f6f1e8',
          200: '#ede3cf',
          300: '#ddceac'
        },
        // Ink — warm charcoal (dark mode + text)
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
        // Lamp — signature ochre accent (ex-emerald role)
        emerald: {
          50: '#fbf3e3',
          100: '#f4e4c0',
          200: '#e9c77f',
          300: '#dda94a',
          400: '#d09430',
          500: '#c88a3e',
          600: '#b07429',
          700: '#8a5a1f',
          800: '#64421a',
          900: '#3f2a12',
          950: '#221506'
        },
        lamp: {
          50: '#fbf3e3',
          100: '#f4e4c0',
          300: '#dda94a',
          500: '#c88a3e',
          600: '#b07429',
          700: '#8a5a1f'
        },
        // Brand alias — map to ochre for legacy class usage
        brand: {
          50: '#fbf3e3',
          100: '#f4e4c0',
          500: '#c88a3e',
          600: '#b07429',
          700: '#8a5a1f'
        },
        // Rust — danger (ex-red role) — keeps red perception, drops neon
        red: {
          50: '#fbeeeb',
          100: '#f4d6cf',
          200: '#e8aa9d',
          300: '#d97c69',
          400: '#c45c47',
          500: '#a84332',
          600: '#8f3a2a',
          700: '#702d21',
          800: '#53211a',
          900: '#361712',
          950: '#1d0a07'
        },
        // Sage — status "libre" (warm green, reads on paper)
        sage: {
          50: '#eff3ee',
          100: '#d9e2d5',
          300: '#97b194',
          500: '#4f7a5c',
          600: '#3c5f46',
          700: '#2e4a37'
        },
        // Dusk — status "à inspecter" (ink blue-grey)
        dusk: {
          50: '#eef0f4',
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
