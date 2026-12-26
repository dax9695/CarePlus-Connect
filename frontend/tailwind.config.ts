import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "var(--bg)",
        surface: "var(--surface)",
        subtle: "var(--surface-subtle)",
        "surface-hover": "var(--surface-hover)",
        line: "var(--border)",
        "line-strong": "var(--border-strong)",
        ink: "var(--text)",
        "ink-muted": "var(--text-muted)",
        "ink-subtle": "var(--text-subtle)",
        accent: "var(--accent)",
        "accent-hover": "var(--accent-hover)",
        "accent-fg": "var(--accent-fg)",
        "accent-soft": "var(--accent-soft)",
        "accent-soft-fg": "var(--accent-soft-fg)",
        status: {
          ok: "var(--status-ok-bg)",
          "ok-fg": "var(--status-ok-fg)",
          "ok-line": "var(--status-ok-border)",
          warn: "var(--status-warn-bg)",
          "warn-fg": "var(--status-warn-fg)",
          "warn-line": "var(--status-warn-border)",
          err: "var(--status-err-bg)",
          "err-fg": "var(--status-err-fg)",
          "err-line": "var(--status-err-border)",
          info: "var(--status-info-bg)",
          "info-fg": "var(--status-info-fg)",
          "info-line": "var(--status-info-border)",
        },
        /* Legacy alias kept safe during transitions */
        zydus: {
          navy: "#1F4E5B",
          navyLight: "#2B6271",
          navyDark: "#153640",
          teal: "#1F4E5B",
          tealLight: "#4DA89B",
          tealSoft: "#E6EFE9",
          slate: "#5C646D",
          border: "#E5E4DF",
        },
      },
      fontFamily: {
        sans: [
          "var(--font-sans)",
          "Plus Jakarta Sans",
          "Inter",
          "Noto Sans Gujarati",
          "Noto Sans Devanagari",
          "Nirmala UI",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        mono: [
          "var(--font-mono)",
          "JetBrains Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
    },
  },
  plugins: [],
};

export default config;
