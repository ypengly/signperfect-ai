/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      boxShadow: { soft: '0 1px 2px rgba(0,0,0,.04), 0 8px 30px rgba(0,0,0,.06)' },
      fontFamily: { script: ['"Snell Roundhand"', '"Segoe Script"', '"Brush Script MT"', 'cursive'] },
    },
  },
  plugins: [],
}
