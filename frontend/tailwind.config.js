/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./features/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#FFFFFF",
        blushBg: "#FFF5F1",
        coral: {
          DEFAULT: "#FF8B7B",
          hover: "#F47463",
          peach: "#F8C8BA",
          blush: "#F4E7E1",
        },
        ink: {
          DEFAULT: "#292929",
          muted: "#777777",
        },
        line: "#EAEAEA",
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
    },
  },
  plugins: [],
};
