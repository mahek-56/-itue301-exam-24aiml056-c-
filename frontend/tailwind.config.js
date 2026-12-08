/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#0F766E",
          50: "#F0FDFA",
          100: "#CCFBF1",
          600: "#0D9488",
          700: "#0F766E",
          800: "#115E59"
        },
        navy: {
          DEFAULT: "#14283F",
          light: "#1E3A5F"
        },
        mint: {
          DEFAULT: "#2DD4BF"
        },
        surface: "#F6F8FA"
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"]
      }
    }
  },
  plugins: []
};
