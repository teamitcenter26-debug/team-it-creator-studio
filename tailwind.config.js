/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        navy: "#08276A",
        navyDark: "#061C4E",
        cyan: { DEFAULT: "#00ADF1", dark: "#0093CE" },
        indigo: { DEFAULT: "#4F46E5" },
        slate: { DEFAULT: "#111827" },
        bg: "#F8FAFC",
      },
      fontFamily: {
        sans: ["ui-sans-system", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
};
