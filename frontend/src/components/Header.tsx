"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, Moon, Sun } from "lucide-react";

interface HeaderProps {
  apiOnline: boolean;
}

export function Header({ apiOnline }: HeaderProps) {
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

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    document.documentElement.classList.toggle("light", next === "light");
    try {
      localStorage.setItem("zydus_theme", next);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0D1117]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        {/* Patient Portal Brand */}
        <Link href="/" className="flex items-center gap-3">
          <div className="glow-teal flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 via-teal-400 to-emerald-500 text-white shadow-sm transition-transform duration-300 hover:scale-105">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
              CarePlus{" "}
              <span className="animate-gradient-flow bg-gradient-to-r from-cyan-300 via-emerald-300 to-teal-300 bg-clip-text text-transparent">
                Connect
              </span>
            </h1>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <span className="relative flex h-2 w-2">
                {apiOnline && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                )}
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${
                    apiOnline ? "bg-emerald-400" : "bg-rose-400"
                  }`}
                />
              </span>
              <span>{apiOnline ? "Live" : "Offline"} · Zydus Hospitals, Ahmedabad</span>
            </div>
          </div>
        </Link>

        {/* Right Controls: Theme Toggle + Link to Separate Admin Page */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="btn-press flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-[#161C24]/90 shadow-sm transition-all hover:scale-105 hover:border-teal-400/50"
          >
            {theme === "dark" ? (
              <Sun key="sun" className="animate-spin-in h-5 w-5 text-amber-300" />
            ) : (
              <Moon key="moon" className="animate-spin-in h-5 w-5 text-indigo-600" />
            )}
          </button>

          <Link
            href="/admin"
            className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#161C24]/90 px-3.5 py-2 text-xs font-semibold text-slate-300 transition hover:border-violet-400/50 hover:text-white"
          >
            <span>Staff Admin</span>
            <ArrowRight className="h-3.5 w-3.5 text-violet-400" />
          </Link>
        </div>
      </div>
    </header>
  );
}
