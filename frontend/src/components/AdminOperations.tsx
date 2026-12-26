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
      <nav
        aria-label="Admin sections"
        className="clinical-card grid grid-cols-2 gap-1.5 p-1.5"
      >
        <button
          onClick={() => setSection("analytics")}
          className={`btn-press flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors duration-150 ${
            section === "analytics"
              ? "bg-accent text-accent-fg"
              : "text-ink-muted hover:bg-subtle hover:text-ink"
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          Overview
        </button>
        <button
          onClick={() => setSection("manage")}
          className={`btn-press flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors duration-150 ${
            section === "manage"
              ? "bg-accent text-accent-fg"
              : "text-ink-muted hover:bg-subtle hover:text-ink"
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
