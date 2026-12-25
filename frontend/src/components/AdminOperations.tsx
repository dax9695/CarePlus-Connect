"use client";

import { useState } from "react";
import { BarChart3, Database } from "lucide-react";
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
    <div className="space-y-6">
      {/* Admin Sub-tabs */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#0F2942]">
            Hospital Operations & Database Admin
          </h2>
          <p className="text-xs text-slate-500">
            Live Pandas telemetry & no-code SQLite data entry forms for instant interview demos.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            onClick={() => setSection("analytics")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition sm:text-sm ${
              section === "analytics"
                ? "bg-[#0F2942] text-white shadow-sm"
                : "text-slate-600 hover:text-[#0F2942]"
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Live Analytics
          </button>
          <button
            onClick={() => setSection("manage")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition sm:text-sm ${
              section === "manage"
                ? "bg-[#0D9488] text-white shadow-sm"
                : "text-slate-600 hover:text-[#0F2942]"
            }`}
          >
            <Database className="h-4 w-4" />
            Add / Manage Data
          </button>
        </div>
      </div>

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
  );
}
