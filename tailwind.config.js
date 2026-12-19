/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}', './public/index.html'],
  theme: {
    extend: {
      colors: {
        paper: '#f3efe6',
        ink: '#1c1917',
        mist: '#78716c',
        line: '#e7e0d4',
      },
      fontFamily: {
        sans: ['Outfit', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Instrument Serif"', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 24px 60px -28px rgba(28, 25, 23, 0.28)',
      },
    },
  },
  plugins: [],
};
