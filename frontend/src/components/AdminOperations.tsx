"use client";

import { useState } from "react";
import { BarChart3, PlusCircle } from "lucide-react";
import { AnalyticsDashboard } from "./AnalyticsDashboard";
import { DataManagerForms } from "./DataManagerForms";

interface AdminOperationsProps {
  refreshSignal: number;
  onDataMutated: () => void;
}

export function AdminOperations({
  refreshSignal,
  onDataMutated,
}: AdminOperationsProps) {
  const [section, setSection] = useState<"analytics" | "manage">("analytics");

  return (
    <div className="mx-auto max-w-6xl space-y-6 animate-fade-in">
      {/* Clean 2-Tab Admin Bar */}
      <nav
        aria-label="Admin sections"
        className="glass-panel grid grid-cols-2 gap-2 rounded-2xl p-1.5"
      >
        <button
          onClick={() => setSection("analytics")}
          className={`btn-press flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-all duration-200 ${
            section === "analytics"
              ? "glow-violet bg-gradient-to-r from-indigo-500 to-sky-500 text-white shadow-sm"
              : "text-slate-300 hover:bg-white/5 hover:text-white"
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          Overview
        </button>
        <button
          onClick={() => setSection("manage")}
          className={`btn-press flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-all duration-200 ${
            section === "manage"
              ? "glow-amber bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-sm"
              : "text-slate-300 hover:bg-white/5 hover:text-white"
          }`}
        >
          <PlusCircle className="h-4 w-4" />
          Add / Manage Data
        </button>
      </nav>

      <div key={section} className="animate-fade-up">
        {section === "analytics" ? (
          <AnalyticsDashboard
            refreshSignal={refreshSignal}
            onDataMutated={onDataMutated}
          />
        ) : (
          <DataManagerForms
            refreshSignal={refreshSignal}
            onDataMutated={onDataMutated}
          />
        )}
      </div>
    </div>
  );
}
