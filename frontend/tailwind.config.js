/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
      './App.{js,jsx,ts,tsx}',
      './index.{js,jsx,ts,tsx}',
      './src/**/*.{js,jsx,ts,tsx}',
    ],
    presets: [require('nativewind/preset')],
    darkMode: 'class',
    theme: {
      extend: {
        colors: {
          ink: '#1A1A1A',
          panel: '#2A2A2A',
          mist: '#C4C4C4',
          gold: '#F5C542',
          golddeep: '#F5C542',
          slate: '#8A8A8A',
          foam: '#1A1A1A',
          line: '#E4E4E4',
          blush: '#FFB4B4',
          muted: '#A3A3A3',
        },
      },
    },
    plugins: [],
  };