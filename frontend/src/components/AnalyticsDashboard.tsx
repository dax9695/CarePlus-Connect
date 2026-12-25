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

interface AnalyticsDashboardProps {
  refreshSignal: number;
  onDataMutated: () => void;
}

export function AnalyticsDashboard({
  refreshSignal,
  onDataMutated,
}: AnalyticsDashboardProps) {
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
        `Pushed +15m delay for ${doc.name} — ${res.tokens_updated} patient(s) updated live on the Patient page.`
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
      setAdminNotice(`${doc.name} is back on schedule. Patient wait times updated.`);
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

  const cellColor = (mins: number) => {
    if (mins >= 75) return "bg-rose-600/90 text-white";
    if (mins >= 58) return "bg-amber-500/90 text-slate-950";
    if (mins >= 42) return "bg-amber-400/30 text-amber-200";
    if (mins >= 25) return "bg-teal-500/30 text-teal-100";
    if (mins > 0) return "bg-teal-500/15 text-teal-200";
    return "bg-slate-800/70 text-slate-500";
  };

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center rounded-3xl border border-[#2E3847] bg-[#1A2029] py-20 text-slate-400">
        <RefreshCw className="mr-2 h-5 w-5 animate-spin text-[#14B8A6]" />
        Loading overview...
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-5">
      {/* 4 Vibrant KPI Numbers with Staggered Pop-in */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div
          style={{ animationDelay: "0ms" }}
          className="glass-panel card-interactive animate-scale-in relative overflow-hidden rounded-2xl p-5"
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-400 to-sky-500" />
          <p className="text-xs font-medium text-slate-400">Total Visits</p>
          <p className="mt-1.5 text-3xl font-extrabold text-cyan-300">
            {data.kpis.total_records.toLocaleString()}
          </p>
        </div>
        <div
          style={{ animationDelay: "70ms" }}
          className="glass-panel card-interactive animate-scale-in relative overflow-hidden rounded-2xl p-5"
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 to-teal-400" />
          <p className="text-xs font-medium text-slate-400">Waiting Now</p>
          <p className="mt-1.5 text-3xl font-extrabold text-emerald-300">
            {data.kpis.active_queue}
          </p>
        </div>
        <div
          style={{ animationDelay: "140ms" }}
          className="glass-panel card-interactive animate-scale-in relative overflow-hidden rounded-2xl p-5"
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 to-orange-500" />
          <p className="text-xs font-medium text-slate-400">Avg Wait</p>
          <p className="mt-1.5 text-3xl font-extrabold text-amber-300">
            {data.kpis.avg_wait_mins}
            <span className="ml-1 text-sm font-medium text-slate-400">m</span>
          </p>
        </div>
        <div
          style={{ animationDelay: "210ms" }}
          className="glass-panel card-interactive animate-scale-in relative overflow-hidden rounded-2xl p-5"
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-400 to-fuchsia-500" />
          <p className="text-xs font-medium text-slate-400">Doctors</p>
          <p className="mt-1.5 text-3xl font-extrabold text-violet-300">
            {data.kpis.total_doctors}
          </p>
        </div>
      </div>

      {/* Avg Wait Bar Chart */}
      <div className="rounded-3xl border border-[#2E3847] bg-[#1A2029] p-5 sm:p-6">
        <h3 className="mb-4 text-sm font-bold text-white">
          Average Wait by Department
        </h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data.wait_by_department}
              margin={{ top: 8, right: 12, left: -12, bottom: 16 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#2E3847" />
              <XAxis
                dataKey="department"
                tick={{ fill: "#CBD5E1", fontSize: 11 }}
              />
              <YAxis tick={{ fill: "#94A3B8", fontSize: 11 }} unit="m" />
              <Tooltip
                formatter={(v: number) => [`${v} mins`, "Avg Wait"]}
                contentStyle={{
                  backgroundColor: "#1A2029",
                  borderRadius: "12px",
                  borderColor: "#364152",
                  color: "#F1F5F9",
                }}
              />
              <Bar dataKey="avg_wait_mins" radius={[8, 8, 0, 0]}>
                {data.wait_by_department.map((entry, idx) => (
                  <Cell
                    key={entry.department}
                    fill={
                      ["#14B8A6", "#38BDF8", "#A855F7", "#F59E0B", "#F43F5E"][
                        idx % 5
                      ]
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Admin-Only Live Doctor Schedule Controls */}
      <div className="rounded-3xl border border-amber-500/30 bg-[#1A2029] p-5 sm:p-6">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white">
            Hospital Staff Controls — Doctor Delays
          </h3>
          <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-300">
            Admin / Server Only
          </span>
        </div>
        <p className="mb-4 text-xs text-slate-400">
          Updates triggered here save to SQLite and automatically show up as read-only alerts on the Patient page.
        </p>

        {adminNotice && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-semibold text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {adminNotice}
          </div>
        )}

        <div className="grid gap-2.5 sm:grid-cols-2">
          {doctors.slice(0, 6).map((doc) => (
            <div
              key={doc.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#2E3847] bg-[#141920] px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">{doc.name}</p>
                <p className="truncate text-xs text-slate-400">
                  {doc.department} ·{" "}
                  <span
                    className={
                      doc.delay_mins > 0
                        ? "font-semibold text-amber-300"
                        : "text-emerald-300"
                    }
                  >
                    {doc.delay_mins > 0 ? `Delayed +${doc.delay_mins}m` : "On time"}
                  </span>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  disabled={busyDoctorId === doc.id}
                  onClick={() => triggerDoctorDelay(doc)}
                  className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-500 disabled:opacity-60"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  +15m
                </button>
                {doc.delay_mins > 0 && (
                  <button
                    disabled={busyDoctorId === doc.id}
                    onClick={() => resetDoctorDelay(doc)}
                    title="Reset to On Time"
                    className="rounded-xl bg-[#222A36] p-1.5 text-slate-300 hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Station Queue Controls */}
      <div className="rounded-3xl border border-[#2E3847] bg-[#1A2029] p-5 sm:p-6">
        <h3 className="mb-1 text-sm font-bold text-white">
          Diagnostic Station Queues
        </h3>
        <p className="mb-4 text-xs text-slate-400">
          Tap − or + to test live route changes on the Patient Checkup screen.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {data.station_utilization.map((st) => (
            <div
              key={st.id}
              className="flex items-center justify-between rounded-2xl border border-[#2E3847] bg-[#141920] px-4 py-3.5"
            >
              <div>
                <p className="text-sm font-bold text-white">{st.station_name}</p>
                <p className="text-xs text-slate-400">
                  ~{Math.round(st.estimated_wait_mins)}m wait
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  disabled={updatingStationId === st.id || st.current_queue_count <= 0}
                  onClick={() => adjustQueue(st.id, st.current_queue_count, -1)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#222A36] text-base font-bold text-white hover:bg-[#2E3847] disabled:opacity-40"
                >
                  −
                </button>
                <span className="w-8 text-center text-sm font-extrabold text-[#14B8A6]">
                  {st.current_queue_count}
                </span>
                <button
                  disabled={updatingStationId === st.id}
                  onClick={() => adjustQueue(st.id, st.current_queue_count, 1)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#222A36] text-base font-bold text-white hover:bg-[#2E3847] disabled:opacity-40"
                >
                  +
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Expandable Peak Hour Heatmap */}
      <div className="rounded-3xl border border-[#2E3847] bg-[#1A2029] p-5">
        <button
          onClick={() => setShowHeatmap((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="flex items-center gap-2 text-sm font-bold text-white">
            <Flame className="h-4 w-4 text-amber-400" />
            Peak Hour Heatmap (9 AM – 6 PM)
          </span>
          {showHeatmap ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {showHeatmap && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] border-separate border-spacing-1.5">
              <thead>
                <tr>
                  <th className="px-2 py-1 text-left text-xs font-semibold text-slate-400">
                    Department
                  </th>
                  {data.peak_hour_heatmap[0]?.slots.map((slot) => (
                    <th
                      key={slot.hour}
                      className="px-1 py-1 text-center text-[11px] font-semibold text-slate-400"
                    >
                      {slot.hour_label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.peak_hour_heatmap.map((row) => (
                  <tr key={row.department}>
                    <td className="px-2 py-2 text-xs font-bold text-white">
                      {row.department}
                    </td>
                    {row.slots.map((cell) => (
                      <td
                        key={`${row.department}-${cell.hour}`}
                        className={`rounded-lg px-2 py-2 text-center text-xs font-bold ${cellColor(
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
      </div>
    </div>
  );
}
