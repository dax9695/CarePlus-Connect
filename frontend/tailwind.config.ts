import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        zydus: {
          navy: "#0F2942",
          navyLight: "#1A3E61",
          navyDark: "#091B2D",
          teal: "#0D9488",
          tealLight: "#14B8A6",
          tealSoft: "#F0FDFA",
          slate: "#6E7378",
          border: "#E2E8F0",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "Segoe UI",
          "Noto Sans Gujarati",
          "Noto Sans Devanagari",
          "Nirmala UI",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};

export default config;
