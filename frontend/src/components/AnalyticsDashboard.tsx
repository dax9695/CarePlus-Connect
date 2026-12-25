"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Brain,
  Clock,
  Database,
  Flame,
  Gauge,
  RefreshCw,
  Stethoscope,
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
import type { AnalyticsOverview } from "@/lib/types";

interface AnalyticsDashboardProps {
  refreshSignal: number;
  onDataMutated: () => void;
}

export function AnalyticsDashboard({
  refreshSignal,
  onDataMutated,
}: AnalyticsDashboardProps) {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingStationId, setUpdatingStationId] = useState<number | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await api.getAnalytics();
      setData(overview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics, refreshSignal]);

  const adjustStationQueue = async (id: number, current: number, delta: number) => {
    const nextCount = Math.max(0, current + delta);
    setUpdatingStationId(id);
    try {
      await api.updateStation(id, { current_queue_count: nextCount });
      await loadAnalytics();
      onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update station");
    } finally {
      setUpdatingStationId(null);
    }
  };

  const heatmapCellColor = (waitMins: number) => {
    if (waitMins >= 75) return "bg-rose-600 text-white";
    if (waitMins >= 58) return "bg-amber-500 text-white";
    if (waitMins >= 42) return "bg-amber-200 text-[#0F2942]";
    if (waitMins >= 25) return "bg-teal-200 text-[#0F2942]";
    if (waitMins > 0) return "bg-teal-50 text-[#0F2942]";
    return "bg-slate-50 text-slate-400";
  };

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-slate-500">
        <RefreshCw className="mr-2 h-5 w-5 animate-spin text-[#0D9488]" />
        Running Pandas analytics across zydus_hospital.db...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              OPD Records
            </p>
            <Database className="h-4 w-4 text-[#0D9488]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F2942]">
            {data.kpis.total_records.toLocaleString()}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {data.kpis.active_queue} currently active today
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Avg OPD Wait
            </p>
            <Clock className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F2942]">
            {data.kpis.avg_wait_mins}{" "}
            <span className="text-sm font-semibold text-slate-400">min</span>
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Computed live via Pandas
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Specialists On Duty
            </p>
            <Stethoscope className="h-4 w-4 text-[#0F2942]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F2942]">
            {data.kpis.total_doctors}
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-xs">
            {data.kpis.delayed_doctors > 0 ? (
              <span className="flex items-center gap-1 font-semibold text-amber-600">
                <AlertTriangle className="h-3.5 w-3.5" />
                {data.kpis.delayed_doctors} delayed
              </span>
            ) : (
              <span className="text-emerald-600 font-semibold">All on schedule</span>
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Diagnostic Load
            </p>
            <Gauge className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F2942]">
            {data.kpis.avg_station_utilization_pct}%
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Avg room utilization
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Avg Wait by Department */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#0F2942]">
                Average OPD Wait Time by Department
              </h3>
              <p className="text-xs text-slate-500">
                Pandas aggregation across all non-cancelled tokens
              </p>
            </div>
            <Activity className="h-4 w-4 text-[#0D9488]" />
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.wait_by_department}
                margin={{ top: 10, right: 12, left: -10, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="department"
                  tick={{ fill: "#334155", fontSize: 11, fontWeight: 600 }}
                  angle={-15}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  unit="m"
                />
                <Tooltip
                  formatter={(value: number) => [`${value} mins`, "Avg Wait"]}
                  contentStyle={{
                    borderRadius: "12px",
                    borderColor: "#CBD5E1",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="avg_wait_mins" radius={[8, 8, 0, 0]}>
                  {data.wait_by_department.map((entry, idx) => (
                    <Cell
                      key={entry.department}
                      fill={idx === 0 ? "#0F2942" : idx === 1 ? "#0D9488" : "#38BDF8"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Diagnostic Room Utilization % */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#0F2942]">
                Diagnostic Room Utilization %
              </h3>
              <p className="text-xs text-slate-500">
                Adjust live queues (+/-) to watch Patient Gold Router adapt immediately
              </p>
            </div>
            <Gauge className="h-4 w-4 text-[#0D9488]" />
          </div>

          <div className="space-y-3">
            {data.station_utilization.map((st) => (
              <div
                key={st.id}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#0F2942]">
                      {st.station_name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {st.floor} · Avg test {st.avg_test_mins}m · Est wait{" "}
                      {Math.round(st.estimated_wait_mins)}m
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={updatingStationId === st.id || st.current_queue_count <= 0}
                      onClick={() => adjustStationQueue(st.id, st.current_queue_count, -1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 bg-white text-sm font-bold text-[#0F2942] hover:bg-slate-100 disabled:opacity-40"
                    >
                      -
                    </button>
                    <span className="w-16 text-center text-xs font-extrabold text-[#0F2942]">
                      {st.current_queue_count} queued
                    </span>
                    <button
                      disabled={updatingStationId === st.id}
                      onClick={() => adjustStationQueue(st.id, st.current_queue_count, 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 bg-white text-sm font-bold text-[#0F2942] hover:bg-slate-100 disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all ${
                        st.utilization_pct >= 75
                          ? "bg-rose-500"
                          : st.utilization_pct >= 50
                          ? "bg-amber-500"
                          : "bg-[#0D9488]"
                      }`}
                      style={{ width: `${st.utilization_pct}%` }}
                    />
                  </div>
                  <span className="w-12 text-right text-xs font-bold text-[#0F2942]">
                    {Math.round(st.utilization_pct)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Peak Hour Bottleneck Heatmap (9 AM - 6 PM) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-[#0F2942]">
              <Flame className="h-5 w-5 text-amber-500" />
              Peak Hour Bottleneck Heatmap (9 AM – 6 PM)
            </h3>
            <p className="text-xs text-slate-500">
              Average wait minutes per hour slot & department across Zydus Hospitals Ahmedabad
            </p>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-semibold text-slate-600">
            <span className="rounded bg-teal-50 px-2 py-0.5">&lt;25m</span>
            <span className="rounded bg-teal-200 px-2 py-0.5">25–42m</span>
            <span className="rounded bg-amber-200 px-2 py-0.5">42–58m</span>
            <span className="rounded bg-amber-500 px-2 py-0.5 text-white">58–75m</span>
            <span className="rounded bg-rose-600 px-2 py-0.5 text-white">75m+</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-separate border-spacing-1.5">
            <thead>
              <tr>
                <th className="w-40 px-2 py-1 text-left text-xs font-bold text-slate-500">
                  Department
                </th>
                {data.peak_hour_heatmap[0]?.slots.map((slot) => (
                  <th
                    key={slot.hour}
                    className="px-1 py-1 text-center text-[11px] font-bold text-slate-600"
                  >
                    {slot.hour_label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.peak_hour_heatmap.map((row) => (
                <tr key={row.department}>
                  <td className="px-2 py-2 text-xs font-bold text-[#0F2942]">
                    {row.department}
                  </td>
                  {row.slots.map((cell) => (
                    <td
                      key={`${row.department}-${cell.hour}`}
                      title={`${row.department} @ ${cell.hour_label}: ${cell.avg_wait_mins} mins avg (${cell.volume} visits)`}
                      className={`rounded-lg px-2 py-2.5 text-center text-[11px] font-bold transition ${heatmapCellColor(
                        cell.avg_wait_mins
                      )}`}
                    >
                      <div>{Math.round(cell.avg_wait_mins)}m</div>
                      <div className="text-[9px] font-medium opacity-80">
                        n={cell.volume}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ML Model Transparency Card */}
      <div className="rounded-2xl border border-teal-200 bg-gradient-to-r from-[#0F2942] to-[#1A3E61] p-5 text-white shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-teal-200">
              <Brain className="h-4 w-4" />
              Scikit-Learn Wait-Time Prediction Engine
            </p>
            <h3 className="text-lg font-extrabold">
              {data.ml_model.model_name} (Auto-trained on SQLite)
            </h3>
            <p className="text-xs text-slate-300">
              Training Samples: {data.ml_model.training_samples?.toLocaleString() || "N/A"} · Test Split:{" "}
              {data.ml_model.test_samples || "N/A"}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-white/10 px-4 py-2.5 text-center">
              <p className="text-[10px] uppercase tracking-wide text-teal-200">R² Score</p>
              <p className="text-lg font-extrabold">{data.ml_model.metrics.r2_score}</p>
            </div>
            <div className="rounded-xl bg-white/10 px-4 py-2.5 text-center">
              <p className="text-[10px] uppercase tracking-wide text-teal-200">MAE</p>
              <p className="text-lg font-extrabold">{data.ml_model.metrics.mae_mins}m</p>
            </div>
            <div className="rounded-xl bg-white/10 px-4 py-2.5 text-center">
              <p className="text-[10px] uppercase tracking-wide text-teal-200">RMSE</p>
              <p className="text-lg font-extrabold">{data.ml_model.metrics.rmse_mins}m</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
