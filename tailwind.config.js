/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: ["selector", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        green: {
          900: "#06261c",
          800: "#0b3d2e",
          700: "#1a6b4a",
          600: "#1f6b4d",
        },
        gold: {
          100: "#f4efe4",
          500: "#c9a84c",
          600: "#b8923f",
        },
        cream: {
          50: "#fbf8f1",
          100: "#f4efe4",
        },
        ink: "#14211c",
        muted: "#6b7a72",
      },
      fontFamily: {
        sans: ["Manrope", "system-ui", "sans-serif"],
        brand: ["Cormorant Garamond", "Georgia", "serif"],
      },
      boxShadow: {
        soft: "0 8px 24px rgba(20, 33, 28, 0.06)",
      },
    },
  },
  plugins: [],
};
