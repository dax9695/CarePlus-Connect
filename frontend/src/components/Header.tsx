"use client";

import { Activity, Building2, ShieldCheck, Users } from "lucide-react";

interface HeaderProps {
  role: "patient" | "admin";
  onRoleChange: (role: "patient" | "admin") => void;
  apiOnline: boolean;
  totalRecords?: number;
}

export function Header({
  role,
  onRoleChange,
  apiOnline,
  totalRecords,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        {/* Brand Identity */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F2942] text-white shadow-sm">
              <Activity className="h-6 w-6 text-[#14B8A6]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-[#0F2942] sm:text-xl">
                  ZydusCare <span className="text-[#0D9488]">Flow</span>
                </h1>
                <span className="hidden rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#0D9488] ring-1 ring-inset ring-teal-600/20 sm:inline-flex">
                  Smart OPD Prototype
                </span>
              </div>
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <Building2 className="h-3.5 w-3.5 text-slate-400" />
                <span>Zydus Hospitals, Ahmedabad · S.G. Highway Main Campus</span>
              </p>
            </div>
          </div>

          {/* Mobile Status Badge */}
          <div className="flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 lg:hidden">
            <span
              className={`h-2 w-2 rounded-full ${
                apiOnline ? "bg-emerald-500 animate-pulse" : "bg-rose-500"
              }`}
            />
            {apiOnline ? "Live DB" : "Offline"}
          </div>
        </div>

        {/* Role Switcher & Status */}
        <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600 lg:flex">
            <span
              className={`h-2 w-2 rounded-full ${
                apiOnline ? "bg-emerald-500 animate-pulse" : "bg-rose-500"
              }`}
            />
            <span className="font-medium text-[#0F2942]">
              {apiOnline ? "SQLite Live" : "Backend Offline"}
            </span>
            {typeof totalRecords === "number" && totalRecords > 0 && (
              <span className="text-slate-400">
                · {totalRecords.toLocaleString()} records
              </span>
            )}
          </div>

          <div
            role="tablist"
            aria-label="View Switcher"
            className="grid w-full grid-cols-2 rounded-xl bg-slate-100 p-1 sm:w-auto sm:inline-flex"
          >
            <button
              role="tab"
              aria-selected={role === "patient"}
              onClick={() => onRoleChange("patient")}
              className={`flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm ${
                role === "patient"
                  ? "bg-[#0F2942] text-white shadow-sm"
                  : "text-slate-600 hover:text-[#0F2942]"
              }`}
            >
              <Users className="h-4 w-4" />
              <span className="truncate">Patient Companion</span>
            </button>
            <button
              role="tab"
              aria-selected={role === "admin"}
              onClick={() => onRoleChange("admin")}
              className={`flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm ${
                role === "admin"
                  ? "bg-[#0D9488] text-white shadow-sm"
                  : "text-slate-600 hover:text-[#0F2942]"
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span className="truncate">Ops & Database Admin</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
