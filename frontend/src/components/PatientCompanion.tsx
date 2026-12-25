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
  activeCls: string;
}> = [
  {
    id: "queue",
    label: "My Queue",
    icon: Clock,
    activeCls: "glow-teal bg-gradient-to-r from-cyan-500 to-teal-500 text-white shadow-sm",
  },
  {
    id: "router",
    label: "Checkup Steps",
    icon: ListChecks,
    activeCls: "glow-emerald bg-gradient-to-r from-emerald-500 to-teal-400 text-white shadow-sm",
  },
  {
    id: "wayfinder",
    label: "Campus Map",
    icon: Compass,
    activeCls: "glow-violet bg-gradient-to-r from-sky-500 to-indigo-500 text-white shadow-sm",
  },
  {
    id: "labs",
    label: "Lab Reports",
    icon: FileText,
    activeCls: "glow-violet bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white shadow-sm",
  },
];

export function PatientCompanion({
  refreshSignal,
  onDataMutated,
}: PatientCompanionProps) {
  const [tab, setTab] = useState<PatientTab>("queue");

  return (
    <div className="mx-auto max-w-5xl space-y-6 animate-fade-in">
      {/* Simple Elevated Pill Navigation */}
      <nav
        aria-label="Patient features"
        className="glass-panel grid grid-cols-2 gap-2 rounded-2xl p-1.5 sm:grid-cols-4"
      >
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`btn-press flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-all duration-200 ${
                active
                  ? item.activeCls
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 transition-transform duration-200 ${active ? "scale-110" : ""}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Screen with Smooth Tab Transition */}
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
