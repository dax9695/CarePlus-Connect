"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { api } from "@/lib/api";
import type { RouteRecommendation } from "@/lib/types";

const PACKAGE_STATIONS = [
  "Fasting Blood Sample",
  "ECG",
  "2D Echo",
  "Ultrasound",
];

interface DiagnosticRouterModuleProps {
  refreshSignal: number;
}

export function DiagnosticRouterModule({
  refreshSignal,
}: DiagnosticRouterModuleProps) {
  const [completed, setCompleted] = useState<string[]>([]);
  const [route, setRoute] = useState<RouteRecommendation | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadRoute = useCallback(async (doneList: string[]) => {
    setError(null);
    try {
      const rec = await api.recommendRoute(doneList);
      setRoute(rec);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load stations");
    }
  }, []);

  useEffect(() => {
    loadRoute(completed);
  }, [completed, loadRoute, refreshSignal]);

  const toggleStation = (name: string) => {
    setCompleted((prev) =>
      prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name]
    );
  };

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Next Best Stop Card */}
      {route?.all_completed ? (
        <div className="rounded-3xl border border-emerald-500/40 bg-emerald-500/15 p-10 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-400" />
          <h2 className="mt-4 text-2xl font-extrabold text-white">
            All 4 Checkups Complete!
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Your Zydus Gold Wellness results will appear in <strong>Lab Reports</strong> shortly.
          </p>
          <button
            onClick={() => setCompleted([])}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0D9488] px-5 py-3 text-sm font-bold text-white hover:bg-teal-600"
          >
            <RotateCcw className="h-4 w-4" />
            Start Over
          </button>
        </div>
      ) : (
        route?.recommended_next && (
          <div className="glass-panel animate-glow-breathe animate-scale-in flex flex-col gap-5 rounded-3xl border-[#14B8A6]/50 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#14B8A6]/15 px-3 py-1 text-xs font-bold text-[#14B8A6]">
                <Sparkles className="h-3.5 w-3.5" />
                Go Here Next (Shortest Wait)
              </div>
              <h2 className="text-3xl font-extrabold text-white">
                {route.recommended_next.station_name}
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-sm text-slate-300">
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#14B8A6]" />
                  {route.recommended_next.floor}
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-amber-400" />
                  ~{Math.round(route.recommended_next.estimated_wait_mins)} min wait
                </span>
              </div>
            </div>

            <button
              onClick={() => toggleStation(route.recommended_next!.station_name)}
              className="btn-press glow-emerald inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 px-7 py-4 text-base font-bold text-white transition hover:brightness-110"
            >
              <Check className="h-5 w-5" />
              Mark Done
            </button>
          </div>
        )
      )}

      {/* Simple 4-Step Interactive Checklist */}
      <div className="rounded-2xl border border-[#2E3847] bg-[#1A2029] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            Gold Wellness Checklist ({completed.length}/{PACKAGE_STATIONS.length})
          </h3>
          {completed.length > 0 && (
            <button
              onClick={() => setCompleted([])}
              className="text-xs font-semibold text-[#14B8A6] hover:underline"
            >
              Reset
            </button>
          )}
        </div>

        <div className="space-y-2.5">
          {route?.ordered_remaining.map((st, idx) => (
            <button
              key={st.station_name}
              onClick={() => toggleStation(st.station_name)}
              style={{ animationDelay: `${idx * 70}ms` }}
              className={`card-interactive animate-fade-up flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left transition ${
                idx === 0
                  ? "border-[#14B8A6]/60 bg-[#14B8A6]/10"
                  : "border-[#2E3847] bg-[#141920] hover:border-slate-500"
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-slate-500 text-xs font-bold text-slate-300">
                  {idx + 1}
                </div>
                <div>
                  <p className="text-sm font-bold text-white">{st.station_name}</p>
                  <p className="text-xs text-slate-400">{st.floor}</p>
                </div>
              </div>
              <span className="text-xs font-semibold text-teal-300">
                ~{Math.round(st.estimated_wait_mins)}m wait
              </span>
            </button>
          ))}

          {completed.map((name) => (
            <button
              key={name}
              onClick={() => toggleStation(name)}
              className="flex w-full items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3.5 text-left transition hover:bg-emerald-500/20"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-slate-950">
                  <Check className="h-4 w-4 stroke-[3]" />
                </div>
                <p className="text-sm font-semibold text-emerald-200 line-through">
                  {name}
                </p>
              </div>
              <span className="text-xs text-emerald-300">Tap to undo</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
