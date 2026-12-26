"use client";

import { Moon, Sun } from "lucide-react";
import { useAppPreferences } from "./AppPreferences";

export function ThemeToggle() {
  const { theme, toggleTheme } = useAppPreferences();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
      className="btn-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-surface text-ink transition-colors duration-150 hover:border-accent hover:bg-subtle"
    >
      {theme === "dark" ? (
        <Sun className="h-4 w-4 text-[#F6AD55]" />
      ) : (
        <Moon className="h-4 w-4 text-accent" />
      )}
    </button>
  );
}
