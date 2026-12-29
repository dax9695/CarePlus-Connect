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
      className="btn-secondary h-9 min-h-0 w-9 shrink-0 p-0 hover:border-accent"
    >
      {theme === "dark" ? (
        <Sun className="h-4 w-4 text-[#F6AD55]" />
      ) : (
        <Moon className="h-4 w-4 text-accent" />
      )}
    </button>
  );
}
