export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {
    colors: { paper: '#d9c5a0', cream: '#f3e9d6', cocoa: '#5a3e2b', latte: '#c9b48f', blush: '#e7a0a0' },
    fontFamily: { display: ['"Special Elite"', 'serif'], hand: ['"Caveat"', 'cursive'], sans: ['"Inter"', 'system-ui', 'sans-serif'] }
  } },
  plugins: []
};
