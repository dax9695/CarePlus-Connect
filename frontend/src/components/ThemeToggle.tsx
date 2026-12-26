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
      title={theme === "dark" ? "Switch to Warm Alabaster (Light)" : "Switch to Deep Slate (Dark)"}
      className="btn-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink-muted transition-colors duration-150 hover:border-line-strong hover:bg-subtle hover:text-ink"
    >
      {theme === "dark" ? (
        <Sun className="h-4 w-4 text-[#F6AD55]" />
      ) : (
        <Moon className="h-4 w-4 text-ink-muted" />
      )}
    </button>
  );
}
