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
import { useAppPreferences } from "./AppPreferences";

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
  const { t } = useAppPreferences();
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
    <div className="space-y-6">
      {error && (
        <div className="pill-err rounded-xl px-4 py-3 text-sm font-medium">
          {error}
        </div>
      )}

      {route?.all_completed ? (
        <div className="clinical-card p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent-soft-fg">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-2xl font-bold text-ink">
            {t.modules.allComplete}
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Your CarePlus Gold Wellness results will appear in{" "}
            <strong className="text-ink">Lab Reports</strong> shortly.
          </p>
          <button
            onClick={() => setCompleted([])}
            className="btn-press mt-6 inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
          >
            <RotateCcw className="h-4 w-4" />
            Start Over
          </button>
        </div>
      ) : (
        route?.recommended_next && (
          <div className="clinical-card flex flex-col gap-5 border-l-4 border-l-accent p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div className="space-y-2">
              <div className="pill-ok inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-semibold">
                <Sparkles className="h-3.5 w-3.5" />
                {t.modules.recommendedNext}
              </div>
              <h2 className="text-2xl font-bold text-ink sm:text-3xl">
                {route.recommended_next.station_name}
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-sm text-ink-muted">
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-accent" />
                  {route.recommended_next.floor}
                </span>
                <span className="font-clinical-mono flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-status-warn-fg" />
                  ~{Math.round(route.recommended_next.estimated_wait_mins)} min wait
                </span>
              </div>
            </div>

            <button
              onClick={() => toggleStation(route.recommended_next!.station_name)}
              className="btn-press inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
            >
              <Check className="h-4 w-4" />
              {t.modules.markDone}
            </button>
          </div>
        )
      )}

      <div className="clinical-card p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-ink">
            Gold Wellness Checklist{" "}
            <span className="font-clinical-mono text-ink-muted">
              ({completed.length}/{PACKAGE_STATIONS.length})
            </span>
          </h3>
          {completed.length > 0 && (
            <button
              onClick={() => setCompleted([])}
              className="text-xs font-semibold text-accent hover:underline"
            >
              {t.modules.reset}
            </button>
          )}
        </div>

        <div className="space-y-2.5">
          {route?.ordered_remaining.map((st, idx) => (
            <button
              key={st.station_name}
              onClick={() => toggleStation(st.station_name)}
              className={`btn-press flex w-full items-center justify-between rounded-lg border px-4 py-3.5 text-left transition-colors duration-150 ${
                idx === 0
                  ? "border-accent bg-accent-soft/60"
                  : "border-line bg-subtle hover:border-line-strong"
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-full border border-line-strong bg-surface font-clinical-mono text-xs font-semibold text-ink">
                  {idx + 1}
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">{st.station_name}</p>
                  <p className="text-xs text-ink-muted">{st.floor}</p>
                </div>
              </div>
              <span className="font-clinical-mono text-xs font-semibold text-accent">
                ~{Math.round(st.estimated_wait_mins)}m wait
              </span>
            </button>
          ))}

          {completed.map((name) => (
            <button
              key={name}
              onClick={() => toggleStation(name)}
              className="pill-ok flex w-full items-center justify-between rounded-lg px-4 py-3.5 text-left transition-opacity hover:opacity-85"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-accent-fg">
                  <Check className="h-4 w-4 stroke-[2.5]" />
                </div>
                <p className="text-sm font-semibold line-through">{name}</p>
              </div>
              <span className="text-xs font-medium">Tap to undo</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
