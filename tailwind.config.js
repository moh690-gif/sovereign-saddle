/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        saddle: {
          leather: '#7C4728',
          bronze: '#C59B6D',
          burgundy: '#8B1E24',
          ink: '#111111',
          pearl: '#F8F7F4',
          border: '#E6E1D8',
          darkBg: '#12100E',
          darkCard: '#1E1915',
          darkText: '#F2ECE4',
          darkBorder: '#2E261F',
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"IBM Plex Sans Arabic"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        latin: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
