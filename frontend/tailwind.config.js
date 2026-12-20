/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        civic: {
          bg: '#F5F8FA',
          midnight: '#101C2C',
          deep: '#17263B',
          teal: '#10B9A5',
          cyan: '#36CFC9',
          warn: '#F5A623',
          crit: '#EF5350',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
