"use client";

import { useState } from "react";
import { Clock, Compass, FileText, ListChecks } from "lucide-react";
import { CampusWayfinderModule } from "./CampusWayfinderModule";
import { DiagnosticRouterModule } from "./DiagnosticRouterModule";
import { LabExplainerModule } from "./LabExplainerModule";
import { OpdQueueModule } from "./OpdQueueModule";

type PatientTab = "queue" | "router" | "wayfinder" | "labs";

interface PatientCompanionProps {
  refreshSignal: number;
  onDataMutated: () => void;
}

const TABS: Array<{
  id: PatientTab;
  label: string;
  icon: typeof Clock;
}> = [
  { id: "queue", label: "My Queue", icon: Clock },
  { id: "router", label: "Checkup Steps", icon: ListChecks },
  { id: "wayfinder", label: "Campus Map", icon: Compass },
  { id: "labs", label: "Lab Reports", icon: FileText },
];

export function PatientCompanion({
  refreshSignal,
  onDataMutated,
}: PatientCompanionProps) {
  const [tab, setTab] = useState<PatientTab>("queue");

  return (
    <div className="mx-auto max-w-5xl space-y-6 animate-fade-in">
      <nav
        aria-label="Patient features"
        className="clinical-card grid grid-cols-2 gap-1.5 p-1.5 sm:grid-cols-4"
      >
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`btn-press flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors duration-150 ${
                active
                  ? "bg-accent text-accent-fg"
                  : "text-ink-muted hover:bg-subtle hover:text-ink"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div key={tab} className="animate-fade-up">
        {tab === "queue" && (
          <OpdQueueModule
            refreshSignal={refreshSignal}
            onDataMutated={onDataMutated}
          />
        )}
        {tab === "router" && (
          <DiagnosticRouterModule refreshSignal={refreshSignal} />
        )}
        {tab === "wayfinder" && <CampusWayfinderModule />}
        {tab === "labs" && <LabExplainerModule refreshSignal={refreshSignal} />}
      </div>
    </div>
  );
}
