"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  HeartPulse,
  MapPin,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Users,
  Zap,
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
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadRoute = useCallback(async (doneList: string[]) => {
    setLoading(true);
    setError(null);
    try {
      const rec = await api.recommendRoute(doneList);
      setRoute(rec);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to compute route");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoute(completed);
  }, [completed, loadRoute, refreshSignal]);

  const markCompleted = (stationName: string) => {
    if (!completed.includes(stationName)) {
      setCompleted((prev) => [...prev, stationName]);
    }
  };

  const undoCompleted = (stationName: string) => {
    setCompleted((prev) => prev.filter((s) => s !== stationName));
  };

  const resetJourney = () => setCompleted([]);

  const pctDone = Math.round((completed.length / PACKAGE_STATIONS.length) * 100);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0F2942] via-[#163B5D] to-[#0D9488] p-6 text-white shadow-md">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-100 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" />
              Python Greedy Shortest-Wait Router
            </div>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight">
              Zydus Gold Wellness Checkup
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-200">
              Live queue counts from SQLite dynamically reorder your 4 stations so you finish faster and spend less time in waiting corridors.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl bg-white/10 px-4 py-2.5 text-center backdrop-blur-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-100">
                Completed
              </p>
              <p className="text-xl font-extrabold">
                {completed.length} / {PACKAGE_STATIONS.length}
              </p>
            </div>
            {route && !route.all_completed && (
              <div className="rounded-xl bg-white/10 px-4 py-2.5 text-center backdrop-blur-sm">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-100">
                  Est. Time Saved
                </p>
                <p className="text-xl font-extrabold text-teal-200">
                  ~{Math.round(route.time_saved_vs_default_mins)} min
                </p>
              </div>
            )}
            <button
              onClick={() => loadRoute(completed)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2.5 text-xs font-bold text-[#0F2942] shadow-sm transition hover:bg-teal-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh Live Queues
            </button>
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-1.5 flex justify-between text-xs font-medium text-teal-100">
            <span>Package Progress</span>
            <span>{pctDone}% Complete</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/20">
            <div
              className="h-full rounded-full bg-teal-300 transition-all duration-500"
              style={{ width: `${pctDone}%` }}
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Recommended Next Station Spotlight */}
      {route?.all_completed ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 p-10 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-white shadow-md">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h3 className="mt-4 text-xl font-extrabold text-[#0F2942]">
            All 4 Gold Wellness Stations Completed!
          </h3>
          <p className="mt-1.5 max-w-md text-sm text-slate-600">
            Your reports are syncing automatically with Zydus NABL Diagnostics. Visit the{" "}
            <strong className="text-[#0D9488]">Multilingual Lab Explainer</strong> tab to preview plain-language summaries.
          </p>
          <button
            onClick={resetJourney}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1A3E61]"
          >
            <RotateCcw className="h-4 w-4" />
            Restart Wellness Demo
          </button>
        </div>
      ) : (
        route?.recommended_next && (
          <div className="rounded-2xl border-2 border-[#0D9488] bg-white p-6 shadow-md">
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#0D9488] ring-1 ring-teal-600/20">
                  <Zap className="h-3.5 w-3.5" />
                  Fastest Next Station Recommended
                </div>
                <h3 className="flex items-center gap-2.5 text-2xl font-extrabold text-[#0F2942]">
                  <HeartPulse className="h-7 w-7 text-[#0D9488]" />
                  {route.recommended_next.station_name}
                </h3>
                <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-[#0D9488]" />
                    <strong className="text-[#0F2942]">
                      {route.recommended_next.floor}
                    </strong>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-sky-600" />
                    <strong>{route.recommended_next.current_queue_count}</strong> waiting
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-amber-600" />
                    Est. wait{" "}
                    <strong>
                      {Math.round(route.recommended_next.estimated_wait_mins)} mins
                    </strong>{" "}
                    + {route.recommended_next.avg_test_mins}m test
                  </span>
                </div>
                <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  <strong className="text-[#0F2942]">Prep Tip:</strong>{" "}
                  {route.recommended_next.prep_note}
                </p>
              </div>

              <button
                onClick={() => markCompleted(route.recommended_next!.station_name)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0D9488] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-teal-700"
              >
                <CheckCircle2 className="h-5 w-5" />
                Mark Station Completed
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )
      )}

      {/* Dynamic Route Timeline */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#0F2942]">
                Optimized Remaining Route
              </h3>
              <p className="text-xs text-slate-500">
                Dynamically re-sorted by lowest expected turnaround time (updates instantly when stations change in Admin View).
              </p>
            </div>
            {route && !route.all_completed && (
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-[#0F2942]">
                Total Remaining: ~{Math.round(route.total_estimated_remaining_mins)} mins
              </span>
            )}
          </div>

          <div className="space-y-3">
            {route?.ordered_remaining.map((st, idx) => (
              <div
                key={st.station_name}
                className={`flex flex-col gap-3 rounded-xl border p-4 transition sm:flex-row sm:items-center sm:justify-between ${
                  st.is_recommended_next
                    ? "border-[#0D9488] bg-teal-50/40"
                    : "border-slate-200 bg-slate-50/60"
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold ${
                      st.is_recommended_next
                        ? "bg-[#0D9488] text-white"
                        : "bg-[#0F2942] text-white"
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#0F2942]">
                        {st.station_name}
                      </span>
                      {st.is_recommended_next && (
                        <span className="rounded-full bg-[#0D9488] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                          Go Here Next
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">{st.floor}</p>
                    <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-slate-600">
                      <span>
                        Queue: <strong>{st.current_queue_count}</strong>
                      </span>
                      <span>
                        Wait: <strong>{Math.round(st.estimated_wait_mins)}m</strong>
                      </span>
                      <span>
                        Test: <strong>{st.avg_test_mins}m</strong>
                      </span>
                      <span className="font-semibold text-[#0F2942]">
                        Total: ~{Math.round(st.total_turnaround_mins)}m
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => markCompleted(st.station_name)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F2942] transition hover:border-[#0D9488] hover:bg-teal-50 hover:text-[#0D9488]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark Completed
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Completed Checklist */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-[#0F2942]">
              Completed Stations
            </h3>
            {completed.length > 0 && (
              <button
                onClick={resetJourney}
                className="text-xs font-semibold text-[#0D9488] hover:underline"
              >
                Reset all
              </button>
            )}
          </div>

          {completed.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
              <p className="text-sm font-medium text-slate-600">
                No stations completed yet.
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Click &ldquo;Mark Station Completed&rdquo; to watch the Python greedy router dynamically re-rank the rest.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {completed.map((name) => (
                <div
                  key={name}
                  className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-3"
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    <span className="text-sm font-semibold text-[#0F2942] line-through decoration-emerald-500/60">
                      {name}
                    </span>
                  </div>
                  <button
                    onClick={() => undoCompleted(name)}
                    className="text-xs font-semibold text-slate-500 hover:text-[#0F2942]"
                  >
                    Undo
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
