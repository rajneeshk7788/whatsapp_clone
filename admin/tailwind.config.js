/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#0a0014',
        surface: 'rgba(168, 85, 247, 0.04)',
        primary: '#a855f7',
        accent: '#e879f9',
        borderGlass: 'rgba(255, 255, 255, 0.08)',
      },
    },
  },
  plugins: [],
}
