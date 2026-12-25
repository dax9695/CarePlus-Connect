"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const saved =
      typeof window !== "undefined"
        ? (localStorage.getItem("zydus_theme") as "dark" | "light" | null)
        : null;
    const initial = saved === "light" ? "light" : "dark";
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
    document.documentElement.classList.toggle("light", initial === "light");
  }, []);

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    document.documentElement.classList.toggle("light", next === "light");
    try {
      localStorage.setItem("zydus_theme", next);
    } catch {
      // ignore storage failure
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className="btn-press flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-amber-300 shadow-sm backdrop-blur-sm transition hover:scale-105 hover:border-rose-400/50"
    >
      {theme === "dark" ? (
        <Sun key="sun" className="animate-spin-in h-4 w-4 text-amber-300" />
      ) : (
        <Moon key="moon" className="animate-spin-in h-4 w-4 text-indigo-600" />
      )}
    </button>
  );
}
