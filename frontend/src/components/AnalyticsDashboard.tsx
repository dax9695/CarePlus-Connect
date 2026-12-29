"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import type { AnalyticsOverview, Doctor } from "@/lib/types";
import { useAppPreferences } from "./AppPreferences";
import { StatusBadge } from "./ui";

interface AnalyticsDashboardProps {
  refreshSignal: number;
  onDataMutated: () => void;
}

const LIGHT_BARS = ["#153E35", "#296251", "#4C8570", "#B86C1F", "#9E3834"];
const DARK_BARS = ["#6BC6A2", "#83E2B4", "#8AB8D8", "#F7BC68", "#F4948F"];

export function AnalyticsDashboard({
  refreshSignal,
  onDataMutated,
}: AnalyticsDashboardProps) {
  const { theme } = useAppPreferences();
  const isDark = theme === "dark";

  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(false);
  const [updatingStationId, setUpdatingStationId] = useState<number | null>(null);
  const [busyDoctorId, setBusyDoctorId] = useState<number | null>(null);
  const [adminNotice, setAdminNotice] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [overview, docList] = await Promise.all([
        api.getAnalytics(),
        api.getDoctors(),
      ]);
      setData(overview);
      setDoctors(docList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics, refreshSignal]);

  const triggerDoctorDelay = async (doc: Doctor) => {
    setBusyDoctorId(doc.id);
    try {
      const res = await api.simulateDoctorDelay(doc.id, 15, "clinical emergency");
      setAdminNotice(
        `Applied +15m delay for ${doc.name} — ${res.tokens_updated} patient(s) updated live.`
      );
      await loadAnalytics();
      onDataMutated();
      setTimeout(() => setAdminNotice(null), 6000);
    } finally {
      setBusyDoctorId(null);
    }
  };

  const resetDoctorDelay = async (doc: Doctor) => {
    setBusyDoctorId(doc.id);
    try {
      await api.clearDoctorDelay(doc.id);
      setAdminNotice(`${doc.name} is back on schedule.`);
      await loadAnalytics();
      onDataMutated();
      setTimeout(() => setAdminNotice(null), 5000);
    } finally {
      setBusyDoctorId(null);
    }
  };

  const adjustQueue = async (id: number, current: number, delta: number) => {
    setUpdatingStationId(id);
    try {
      await api.updateStation(id, {
        current_queue_count: Math.max(0, current + delta),
      });
      await loadAnalytics();
      onDataMutated();
    } finally {
      setUpdatingStationId(null);
    }
  };

  const cellClass = (mins: number) => {
    if (mins >= 75) return "pill-err";
    if (mins >= 42) return "pill-warn";
    if (mins > 0) return "pill-ok";
    return "bg-subtle text-ink-subtle border border-line";
  };

  if (loading && !data) {
    return (
      <div className="clinical-card flex items-center justify-center py-16 text-sm text-ink-muted">
        <RefreshCw className="mr-2 h-4 w-4 animate-spin text-accent" />
        Loading analytics...
      </div>
    );
  }

  if (!data) return null;

  const barColors = isDark ? DARK_BARS : LIGHT_BARS;
  const gridStroke = isDark ? "#273832" : "#CEDBCE";
  const axisColor = isDark ? "#9EB5AC" : "#3F574F";
  const tooltipStyle = {
    backgroundColor: isDark ? "#15201C" : "#FAFBF7",
    borderRadius: "10px",
    border: `1px solid ${isDark ? "#3D564C" : "#9AB0A0"}`,
    color: isDark ? "#EEF4F1" : "#152B25",
    fontSize: "12px",
    fontFamily: "var(--font-mono), JetBrains Mono, monospace",
  };

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3.5 sm:gap-6 lg:grid-cols-4">
        <div className="clinical-card kpi-stripe-petrol p-4 sm:p-6">
          <p className="text-xs font-semibold text-ink-muted">Total Visits</p>
          <p className="font-clinical-mono mt-1.5 text-2xl font-semibold text-ink sm:mt-2 sm:text-3xl">
            {data.kpis.total_records.toLocaleString()}
          </p>
        </div>
        <div className="clinical-card kpi-stripe-sage p-4 sm:p-6">
          <p className="text-xs font-semibold text-ink-muted">Waiting Now</p>
          <p className="font-clinical-mono mt-1.5 text-2xl font-semibold text-accent sm:mt-2 sm:text-3xl">
            {data.kpis.active_queue}
          </p>
        </div>
        <div className="clinical-card kpi-stripe-amber p-4 sm:p-6">
          <p className="text-xs font-semibold text-ink-muted">Avg Wait</p>
          <p className="font-clinical-mono mt-1.5 text-2xl font-semibold text-status-warn-fg sm:mt-2 sm:text-3xl">
            {data.kpis.avg_wait_mins}
            <span className="ml-1 text-sm font-normal text-ink-muted">m</span>
          </p>
        </div>
        <div className="clinical-card kpi-stripe-slate p-4 sm:p-6">
          <p className="text-xs font-semibold text-ink-muted">Doctors</p>
          <p className="font-clinical-mono mt-1.5 text-2xl font-semibold text-ink sm:mt-2 sm:text-3xl">
            {data.kpis.total_doctors}
          </p>
        </div>
      </div>

      {/* Recharts Bar Chart (Theme-Aware) */}
      <div className="clinical-card p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">
            Average Wait by Department
          </h2>
          <span className="font-clinical-mono text-xs text-ink-muted">
            minutes
          </span>
        </div>
        <div className="h-56 w-full sm:h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data.wait_by_department}
              margin={{ top: 8, right: 8, left: -18, bottom: 20 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke={gridStroke}
              />
              <XAxis
                dataKey="department"
                tick={{ fill: axisColor, fontSize: 10 }}
                tickFormatter={(val: string) =>
                  val.length > 9 ? `${val.slice(0, 8)}…` : val
                }
                interval={0}
                angle={-15}
                textAnchor="end"
                axisLine={{ stroke: gridStroke }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={{ stroke: gridStroke }}
                tickLine={false}
                unit="m"
              />
              <Tooltip
                cursor={{ fill: isDark ? "rgba(255,255,255,0.03)" : "rgba(31,78,91,0.04)" }}
                formatter={(v: number) => [`${v} mins`, "Avg Wait"]}
                contentStyle={tooltipStyle}
              />
              <Bar dataKey="avg_wait_mins" radius={[6, 6, 0, 0]} maxBarSize={56}>
                {data.wait_by_department.map((entry, idx) => (
                  <Cell
                    key={entry.department}
                    fill={barColors[idx % barColors.length]}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Doctor Schedule Delay Controls */}
      <div className="clinical-card p-6">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">
            Doctor Delays (Emergency Updates)
          </h2>
          <span className="pill-warn rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
            Admin Only
          </span>
        </div>
        <p className="mb-4 text-sm text-ink-muted">
          If a doctor is delayed by an emergency, click <strong className="text-ink">+15m</strong> to add 15 minutes to their waiting patients&apos; time. Click the reset arrow once they are back on schedule.
        </p>

        {adminNotice && (
          <div className="pill-ok mb-4 flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-xs font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {adminNotice}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {doctors.slice(0, 6).map((doc) => (
            <div
              key={doc.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-line bg-subtle px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">
                  {doc.name}
                </p>
                <p className="truncate text-xs text-ink-muted">
                  {doc.department} ·{" "}
                  <span
                    className={
                      doc.delay_mins > 0
                        ? "font-clinical-mono font-semibold text-status-warn-fg"
                        : "text-status-ok-fg"
                    }
                  >
                    {doc.delay_mins > 0 ? `+${doc.delay_mins}m delay` : "On time"}
                  </span>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  disabled={busyDoctorId === doc.id}
                  onClick={() => triggerDoctorDelay(doc)}
                  className="btn-danger tabular-nums"
                >
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  +15m
                </button>
                {doc.delay_mins > 0 && (
                  <button
                    type="button"
                    disabled={busyDoctorId === doc.id}
                    onClick={() => resetDoctorDelay(doc)}
                    aria-label={`Reset delay for ${doc.name}`}
                    title="Reset to On Time"
                    className="btn-secondary btn-icon"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Diagnostic Station Queue Controls */}
      <div className="clinical-card p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-ink">
              Test Room Queues (Lab &amp; Scans)
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Set how many patients are currently waiting at each test room. The Patient Portal uses these numbers to send people to the <strong className="text-ink">shortest line first</strong>.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5 text-xs">
            <StatusBadge tone="ok" label="Quick <25m" showIcon={false} />
            <StatusBadge tone="warn" label="Moderate 25–59m" showIcon={false} />
            <StatusBadge tone="err" label="Busy 60m+" showIcon={false} />
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {data.station_utilization.map((st) => {
            const waitMins = Math.round(st.estimated_wait_mins);
            const tone = waitMins >= 60 ? "err" : waitMins >= 25 ? "warn" : "ok";
            const statusText = waitMins >= 60 ? "Busy" : waitMins >= 25 ? "Moderate" : "Quick";
            return (
              <div
                key={st.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-subtle px-4 py-3.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-ink">{st.station_name}</p>
                    <StatusBadge tone={tone} label={statusText} />
                  </div>
                  <p className="text-xs text-ink-muted">
                    Est. wait:{" "}
                    <span className="font-clinical-mono font-semibold text-ink">
                      ~{waitMins} min
                    </span>
                    {st.floor ? ` · ${st.floor}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Remove 1 waiting patient from ${st.station_name}`}
                    title="Remove 1 patient from line"
                    disabled={updatingStationId === st.id || st.current_queue_count <= 0}
                    onClick={() => adjustQueue(st.id, st.current_queue_count, -1)}
                    className="btn-secondary btn-icon"
                  >
                    −
                  </button>
                  <div className="min-w-[60px] text-center">
                    <p className="font-clinical-mono text-base font-bold leading-none text-accent">
                      {st.current_queue_count}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">waiting</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Add 1 waiting patient to ${st.station_name}`}
                    title="Add 1 patient to line"
                    disabled={updatingStationId === st.id}
                    onClick={() => adjustQueue(st.id, st.current_queue_count, 1)}
                    className="btn-secondary btn-icon"
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-4 border-t border-line pt-3 text-xs text-ink-muted">
          Tip: Press <strong className="text-ink">+</strong> when a new patient joins the line, or <strong className="text-ink">−</strong> after a test is finished.
        </p>
      </div>

      {/* Expandable Peak Hour Heatmap */}
      <details
        className="clinical-card group p-6"
        open={showHeatmap}
        onToggle={(e) => setShowHeatmap(e.currentTarget.open)}
      >
        <summary className="flex cursor-pointer list-none items-center justify-between text-base font-bold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
          <span className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-status-warn-fg" aria-hidden="true" />
            Peak Hour Heatmap (9 AM – 6 PM)
          </span>
          <ChevronDown
            className="h-4 w-4 text-ink-muted transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        {showHeatmap && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] border-separate border-spacing-1.5">
              <thead>
                <tr>
                  <th className="px-2 py-1 text-left text-xs font-semibold text-ink-muted">
                    Department
                  </th>
                  {data.peak_hour_heatmap[0]?.slots.map((slot) => (
                    <th
                      key={slot.hour}
                      className="font-clinical-mono px-1 py-1 text-center text-[11px] font-medium text-ink-muted"
                    >
                      {slot.hour_label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.peak_hour_heatmap.map((row) => (
                  <tr key={row.department}>
                    <td className="px-2 py-2 text-xs font-semibold text-ink">
                      {row.department}
                    </td>
                    {row.slots.map((cell) => (
                      <td
                        key={`${row.department}-${cell.hour}`}
                        className={`font-clinical-mono rounded-md px-2 py-2 text-center text-xs font-semibold ${cellClass(
                          cell.avg_wait_mins
                        )}`}
                      >
                        {Math.round(cell.avg_wait_mins)}m
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>
    </div>
  );
}
