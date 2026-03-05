/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        saffron: { DEFAULT: '#f97316', light: '#fed7aa', dark: '#c2410c' },
        tricolor: { saffron: '#FF9933', white: '#FFFFFF', green: '#138808' },
      },
      fontFamily: {
        devanagari: ['Noto Sans Devanagari', 'sans-serif'],
        sans: ['Inter', 'Noto Sans', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
