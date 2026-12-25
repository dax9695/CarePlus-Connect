"use client";

import { useState } from "react";
import { Activity, Compass, Languages, Route } from "lucide-react";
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
  shortDesc: string;
  icon: typeof Activity;
}> = [
  {
    id: "queue",
    label: "Live OPD Queue",
    shortDesc: "AI Wait Predictor",
    icon: Activity,
  },
  {
    id: "router",
    label: "Gold Checkup Router",
    shortDesc: "Greedy Station Path",
    icon: Route,
  },
  {
    id: "wayfinder",
    label: "Campus Wayfinder",
    shortDesc: "Floor Maps & Lifts",
    icon: Compass,
  },
  {
    id: "labs",
    label: "Lab Report Explainer",
    shortDesc: "EN / ગુ / हि",
    icon: Languages,
  },
];

export function PatientCompanion({
  refreshSignal,
  onDataMutated,
}: PatientCompanionProps) {
  const [tab, setTab] = useState<PatientTab>("queue");

  return (
    <div className="space-y-6">
      {/* Sub-navigation Modules */}
      <nav
        aria-label="Patient Journey Modules"
        className="grid grid-cols-2 gap-2.5 lg:grid-cols-4"
      >
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                active
                  ? "border-[#0D9488] bg-[#0F2942] text-white shadow-md"
                  : "border-slate-200 bg-white text-[#0F2942] hover:border-[#0D9488]/60 hover:bg-teal-50/40"
              }`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  active
                    ? "bg-[#0D9488] text-white"
                    : "bg-slate-100 text-[#0D9488]"
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold sm:text-sm">
                  {item.label}
                </p>
                <p
                  className={`truncate text-[11px] ${
                    active ? "text-teal-200" : "text-slate-500"
                  }`}
                >
                  {item.shortDesc}
                </p>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Active Module */}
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
  );
}
