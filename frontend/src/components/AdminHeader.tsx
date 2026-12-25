"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Moon, ShieldCheck, Sun } from "lucide-react";

interface AdminHeaderProps {
  apiOnline: boolean;
  totalRecords?: number;
}

export function AdminHeader({ apiOnline, totalRecords }: AdminHeaderProps) {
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
    <header className="sticky top-0 z-40 border-b border-violet-500/20 bg-[#120F1F]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        {/* Hospital Admin Brand */}
        <Link href="/admin" className="flex items-center gap-3">
          <div className="glow-violet flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-rose-500 text-white shadow-sm transition-transform duration-300 hover:scale-105">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                CarePlus{" "}
                <span className="animate-gradient-flow bg-gradient-to-r from-violet-300 via-fuchsia-300 to-amber-300 bg-clip-text text-transparent">
                  Connect
                </span>
              </h1>
              <span className="hidden rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-300 sm:inline-block">
                Staff Only
              </span>
            </div>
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
              <span>
                {apiOnline ? "SQLite Live" : "Offline"}
                {typeof totalRecords === "number"
                  ? ` · ${totalRecords.toLocaleString()} records`
                  : ""}
              </span>
            </div>
          </div>
        </Link>

        {/* Right Controls: Theme Toggle + Back to Patient Portal */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="btn-press flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-[#161C24]/90 shadow-sm transition-all hover:scale-105 hover:border-violet-400/50"
          >
            {theme === "dark" ? (
              <Sun key="sun" className="animate-spin-in h-5 w-5 text-amber-300" />
            ) : (
              <Moon key="moon" className="animate-spin-in h-5 w-5 text-indigo-600" />
            )}
          </button>

          <Link
            href="/"
            className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#161C24]/90 px-3.5 py-2 text-xs font-semibold text-slate-300 transition hover:border-cyan-400/50 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-cyan-400" />
            <span>Patient Portal</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
