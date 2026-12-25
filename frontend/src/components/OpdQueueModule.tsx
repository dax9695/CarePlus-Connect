"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  Brain,
  CheckCircle2,
  Clock,
  MessageSquareText,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import type { DelayResponse, Doctor, QueueStatus } from "@/lib/types";

const DEPARTMENTS = [
  "Cardiac Sciences",
  "Neurology",
  "Gastroenterology",
  "Orthopedics",
  "Oncology",
];

interface OpdQueueModuleProps {
  refreshSignal: number;
  onDataMutated?: () => void;
}

export function OpdQueueModule({
  refreshSignal,
  onDataMutated,
}: OpdQueueModuleProps) {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDept, setSelectedDept] = useState<string>("Cardiac Sciences");
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>("");
  const [tokenInput, setTokenInput] = useState<string>("ZYD-402");
  const [queueStatus, setQueueStatus] = useState<QueueStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [delayLoading, setDelayLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [alertBanner, setAlertBanner] = useState<DelayResponse | null>(null);

  const loadDoctors = useCallback(async () => {
    try {
      const list = await api.getDoctors();
      setDoctors(list);
      if (list.length > 0 && !selectedDoctorId) {
        const firstInDept = list.find((d) => d.department === selectedDept) || list[0];
        setSelectedDoctorId(String(firstInDept.id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load doctors");
    }
  }, [selectedDept, selectedDoctorId]);

  const fetchTokenQueue = useCallback(async (tokNum: string) => {
    const clean = tokNum.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const status = await api.getQueueByToken(clean);
      setQueueStatus(status);
      setSelectedDept(status.doctor.department);
      setSelectedDoctorId(String(status.doctor.id));
      setTokenInput(status.token.token_number);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Token lookup failed");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchDoctorQueue = useCallback(async (docId: number) => {
    setLoading(true);
    setError(null);
    try {
      const status = await api.getQueueByDoctor(docId);
      setQueueStatus(status);
      setTokenInput(status.token.token_number);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Doctor queue unavailable");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors, refreshSignal]);

  useEffect(() => {
    fetchTokenQueue("ZYD-402");
  }, [fetchTokenQueue, refreshSignal]);

  const deptDoctors = useMemo(
    () => doctors.filter((d) => d.department === selectedDept),
    [doctors, selectedDept]
  );

  const handleDeptChange = (dept: string) => {
    setSelectedDept(dept);
    const matching = doctors.filter((d) => d.department === dept);
    if (matching.length > 0) {
      setSelectedDoctorId(String(matching[0].id));
      fetchDoctorQueue(matching[0].id);
    }
  };

  const handleDoctorChange = (idStr: string) => {
    setSelectedDoctorId(idStr);
    const idNum = Number(idStr);
    if (idNum) fetchDoctorQueue(idNum);
  };

  const handleSimulateDelay = async () => {
    if (!queueStatus) return;
    setDelayLoading(true);
    setError(null);
    try {
      const resp = await api.simulateDoctorDelay(
        queueStatus.doctor.id,
        15,
        "Emergency Clinical Intervention"
      );
      setAlertBanner(resp);
      await fetchTokenQueue(queueStatus.token.token_number);
      await loadDoctors();
      onDataMutated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to simulate delay");
    } finally {
      setDelayLoading(false);
    }
  };

  const handleClearDelay = async () => {
    if (!queueStatus) return;
    setDelayLoading(true);
    try {
      await api.clearDoctorDelay(queueStatus.doctor.id);
      setAlertBanner(null);
      await fetchTokenQueue(queueStatus.token.token_number);
      await loadDoctors();
      onDataMutated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to clear delay");
    } finally {
      setDelayLoading(false);
    }
  };

  const priorityBadge = (priority: string) => {
    if (priority === "Emergency") {
      return "bg-rose-100 text-rose-800 ring-rose-600/20";
    }
    if (priority === "Senior Citizen") {
      return "bg-amber-100 text-amber-800 ring-amber-600/20";
    }
    return "bg-slate-100 text-slate-700 ring-slate-500/20";
  };

  return (
    <div className="space-y-6">
      {/* Simulated WhatsApp / SMS Alert Banner */}
      {alertBanner && (
        <div
          role="alert"
          className="relative overflow-hidden rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 via-white to-teal-50 p-4 shadow-md"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
                <BellRing className="h-5 w-5" />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-[#0F2942]">
                    Live WhatsApp & SMS Alert Dispatched
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                    <MessageSquareText className="h-3 w-3" />
                    {alertBanner.tokens_updated} Active Patient(s) Notified
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-slate-700">
                  {alertBanner.alert_message}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {alertBanner.channels_dispatched.map((ch) => (
                    <span
                      key={ch}
                      className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200"
                    >
                      ✓ {ch}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <button
              onClick={() => setAlertBanner(null)}
              aria-label="Dismiss alert"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Search & Filter Panel */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#0F2942]">
              Live OPD Token & AI Wait-Time Predictor
            </h2>
            <p className="text-xs text-slate-500">
              Select a department & specialist or enter your OPD token number (try{" "}
              <button
                onClick={() => fetchTokenQueue("ZYD-402")}
                className="font-semibold text-[#0D9488] underline decoration-dotted hover:text-[#0F2942]"
              >
                ZYD-402
              </button>
              ).
            </p>
          </div>
          {queueStatus?.ml_model_info && (
            <div className="flex items-center gap-2 rounded-full bg-teal-50 px-3 py-1 text-[11px] font-semibold text-[#0D9488] ring-1 ring-teal-600/20">
              <Brain className="h-3.5 w-3.5" />
              <span>
                {queueStatus.ml_model_info.model_name} · R²{" "}
                {queueStatus.ml_model_info.metrics.r2_score} · MAE{" "}
                {queueStatus.ml_model_info.metrics.mae_mins}m
              </span>
            </div>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Department
            </label>
            <select
              value={selectedDept}
              onChange={(e) => handleDeptChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-[#0F2942] transition hover:border-[#0D9488]"
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Specialist Doctor
            </label>
            <select
              value={selectedDoctorId}
              onChange={(e) => handleDoctorChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-[#0F2942] transition hover:border-[#0D9488]"
            >
              {(deptDoctors.length > 0 ? deptDoctors : doctors).map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name} ({doc.room_number})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Track by Token ID
            </label>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchTokenQueue(tokenInput);
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
                  placeholder="e.g., ZYD-402"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm font-semibold uppercase text-[#0F2942] placeholder:font-normal placeholder:normal-case placeholder:text-slate-400"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1A3E61] disabled:opacity-60"
              >
                {loading ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  "Track"
                )}
              </button>
            </form>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {error}
          </div>
        )}
      </div>

      {/* Live Queue Tracker Card */}
      {queueStatus && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Primary Live Status */}
          <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-[#0F2942] px-3 py-1 text-lg font-extrabold tracking-wide text-white">
                    {queueStatus.token.token_number}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${priorityBadge(
                      queueStatus.token.priority_type
                    )}`}
                  >
                    {queueStatus.token.priority_type}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      queueStatus.token.status === "Serving"
                        ? "bg-emerald-100 text-emerald-800"
                        : queueStatus.token.status === "Completed"
                        ? "bg-sky-100 text-sky-800"
                        : "bg-teal-50 text-[#0D9488]"
                    }`}
                  >
                    {queueStatus.token.status}
                  </span>
                </div>
                <p className="mt-2 text-base font-bold text-[#0F2942]">
                  {queueStatus.token.patient_name}
                </p>
                <p className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Stethoscope className="h-3.5 w-3.5 text-[#0D9488]" />
                  <span>
                    {queueStatus.doctor.name} · {queueStatus.doctor.department} ·{" "}
                    <strong className="text-[#0F2942]">
                      {queueStatus.doctor.room_number}
                    </strong>
                  </span>
                </p>
              </div>

              <div className="text-right">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Doctor Status
                </span>
                <div
                  className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    queueStatus.doctor.delay_mins > 0
                      ? "bg-amber-100 text-amber-800 ring-1 ring-amber-400/50"
                      : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/20"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      queueStatus.doctor.delay_mins > 0
                        ? "bg-amber-500 animate-pulse"
                        : "bg-emerald-500"
                    }`}
                  />
                  {queueStatus.doctor.status}
                </div>
              </div>
            </div>

            {/* 3 Hero Metrics */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <CheckCircle2 className="h-4 w-4 text-[#0D9488]" />
                  Current Serving
                </div>
                <p className="mt-1.5 text-2xl font-extrabold text-[#0F2942]">
                  {queueStatus.current_token_serving || "Ready"}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Inside {queueStatus.doctor.room_number}
                </p>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <Users className="h-4 w-4 text-sky-600" />
                  Patients Ahead
                </div>
                <p className="mt-1.5 text-2xl font-extrabold text-[#0F2942]">
                  {queueStatus.patients_ahead}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  of {queueStatus.total_active_in_queue} active in queue
                </p>
              </div>

              <div className="rounded-xl border border-teal-200 bg-gradient-to-br from-[#0F2942] to-[#1A3E61] p-4 text-white">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-200">
                  <Sparkles className="h-4 w-4" />
                  AI Predicted Wait
                </div>
                <p className="mt-1.5 text-2xl font-extrabold">
                  {Math.round(queueStatus.predicted_wait_mins)}{" "}
                  <span className="text-sm font-medium text-teal-200">mins</span>
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-300">
                  <Clock className="h-3 w-3" />
                  Est. Call: {queueStatus.estimated_call_time}
                </p>
              </div>
            </div>

            {/* Live Progress Bar */}
            <div className="space-y-2 rounded-xl bg-slate-50 p-4">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[#0F2942]">Queue Journey Progress</span>
                <span className="text-[#0D9488]">
                  {queueStatus.progress_percent}% closer to consultation
                </span>
              </div>
              <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0F2942] via-[#0D9488] to-[#14B8A6] transition-all duration-700"
                  style={{ width: `${queueStatus.progress_percent}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>Checked In ({queueStatus.token.appointment_time})</span>
                <span>Avg Consult: {queueStatus.doctor.avg_consultation_mins}m</span>
                <span>Doctor Cabin</span>
              </div>
            </div>

            {/* Delay Simulation Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <p className="text-sm font-bold text-[#0F2942]">
                    Live Disruption Simulation
                  </p>
                  <p className="text-xs text-slate-600">
                    Writes delay to SQLite, recalculates all active tokens & sends WhatsApp/SMS alert.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleSimulateDelay}
                  disabled={delayLoading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-amber-700 disabled:opacity-60 sm:text-sm"
                >
                  {delayLoading ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <AlertTriangle className="h-4 w-4" />
                  )}
                  Simulate Doctor Emergency Delay (+15 mins)
                </button>
                {queueStatus.doctor.delay_mins > 0 && (
                  <button
                    onClick={handleClearDelay}
                    disabled={delayLoading}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Delay
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Live Doctor Queue Preview */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#0F2942]">
                  Live Queue — {queueStatus.doctor.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Auto-ordered by Emergency → Senior Citizen → Normal
                </p>
              </div>
              <button
                onClick={() => fetchTokenQueue(queueStatus.token.token_number)}
                className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 hover:text-[#0F2942]"
                aria-label="Refresh queue"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>

            <div className="space-y-2.5 max-h-[390px] overflow-y-auto pr-1">
              {queueStatus.queue_preview.map((tok, index) => {
                const isSelected = tok.token_number === queueStatus.token.token_number;
                const isServing = tok.status === "Serving";
                return (
                  <button
                    key={tok.id}
                    onClick={() => fetchTokenQueue(tok.token_number)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? "border-[#0D9488] bg-teal-50/70 ring-1 ring-[#0D9488]"
                        : isServing
                        ? "border-emerald-200 bg-emerald-50/50"
                        : "border-slate-100 bg-slate-50/60 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                          isServing
                            ? "bg-emerald-600 text-white"
                            : isSelected
                            ? "bg-[#0D9488] text-white"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {isServing ? "▶" : index}
                      </span>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-extrabold text-[#0F2942]">
                            {tok.token_number}
                          </span>
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${priorityBadge(
                              tok.priority_type
                            )}`}
                          >
                            {tok.priority_type}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">{tok.patient_name}</p>
                      </div>
                    </div>

                    <div className="text-right">
                      {isServing ? (
                        <span className="text-xs font-bold text-emerald-700">
                          Now Serving
                        </span>
                      ) : (
                        <>
                          <p className="text-xs font-bold text-[#0F2942]">
                            {Math.round(tok.predicted_wait_mins)} min
                          </p>
                          <p className="text-[10px] text-slate-400">
                            Slot {tok.appointment_time}
                          </p>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
              {queueStatus.queue_preview.length === 0 && (
                <p className="py-6 text-center text-sm text-slate-500">
                  No active patients in this queue.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
