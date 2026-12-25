"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Phone,
  RefreshCw,
  Search,
  Stethoscope,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import type { Doctor, PatientAlert, QueueStatus } from "@/lib/types";

interface OpdQueueModuleProps {
  refreshSignal: number;
  onDataMutated?: () => void;
}

export function OpdQueueModule({ refreshSignal }: OpdQueueModuleProps) {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [tokenInput, setTokenInput] = useState<string>("ZYD-402");
  const [activeToken, setActiveToken] = useState<string>("ZYD-402");
  const [queueStatus, setQueueStatus] = useState<QueueStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Progressive disclosure toggles
  const [showDoctorPicker, setShowDoctorPicker] = useState<boolean>(false);
  const [showFullLine, setShowFullLine] = useState<boolean>(false);

  // Patient's own 15-min mobile alert state
  const [phoneInput, setPhoneInput] = useState<string>("");
  const [savedAlert, setSavedAlert] = useState<PatientAlert | null>(null);
  const [editingPhone, setEditingPhone] = useState<boolean>(false);
  const [alertSaving, setAlertSaving] = useState<boolean>(false);
  const [alertError, setAlertError] = useState<string | null>(null);
  const [showPreviewMsg, setShowPreviewMsg] = useState<boolean>(false);

  const loadDoctors = useCallback(async () => {
    try {
      const list = await api.getDoctors();
      setDoctors(list);
    } catch {
      // Quiet fallback
    }
  }, []);

  const fetchTokenQueue = useCallback(
    async (tokNum: string, silent = false) => {
      const clean = tokNum.trim().toUpperCase();
      if (!clean) return;
      if (!silent) {
        setLoading(true);
        setError(null);
        setAlertError(null);
        setShowPreviewMsg(false);
      }
      try {
        const status = await api.getQueueByToken(clean);
        setQueueStatus(status);
        setActiveToken(status.token.token_number);
        if (!silent) setTokenInput(status.token.token_number);
        const alertInfo = await api
          .getPatientAlert(status.token.token_number)
          .catch(() => null);
        setSavedAlert(alertInfo);
        if (!silent) setEditingPhone(!alertInfo);
      } catch (err) {
        if (!silent) {
          setError(err instanceof Error ? err.message : "Token not found");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    []
  );

  const fetchDoctorQueue = useCallback(async (docId: number) => {
    setLoading(true);
    setError(null);
    setAlertError(null);
    setShowPreviewMsg(false);
    try {
      const status = await api.getQueueByDoctor(docId);
      setQueueStatus(status);
      setActiveToken(status.token.token_number);
      setTokenInput(status.token.token_number);
      const alertInfo = await api
        .getPatientAlert(status.token.token_number)
        .catch(() => null);
      setSavedAlert(alertInfo);
      setEditingPhone(!alertInfo);
      setShowDoctorPicker(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No queue for this doctor");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDoctors();
    fetchTokenQueue(activeToken);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal]);

  // Gentle auto-refresh every 10s so hospital/admin updates appear live for patients
  useEffect(() => {
    const timer = setInterval(() => {
      fetchTokenQueue(activeToken, true);
    }, 10000);
    return () => clearInterval(timer);
  }, [activeToken, fetchTokenQueue]);

  const handleSubscribeAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!queueStatus) return;
    setAlertSaving(true);
    setAlertError(null);
    try {
      const saved = await api.subscribePatientAlert({
        token_number: queueStatus.token.token_number,
        mobile_number: phoneInput,
        notify_before_mins: 15,
      });
      setSavedAlert(saved);
      setEditingPhone(false);
      setPhoneInput("");
    } catch (err) {
      setAlertError(
        err instanceof Error ? err.message : "Enter a valid 10-digit number"
      );
    } finally {
      setAlertSaving(false);
    }
  };

  const handleRemoveAlert = async () => {
    if (!queueStatus) return;
    await api.deletePatientAlert(queueStatus.token.token_number).catch(() => null);
    setSavedAlert(null);
    setEditingPhone(true);
    setShowPreviewMsg(false);
  };

  const formatWait = (mins: number) => {
    const m = Math.round(mins);
    if (m <= 0) return "Your turn now!";
    if (m < 60) return `${m} mins`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem === 0 ? `${h} hr` : `${h}h ${rem}m`;
  };

  return (
    <div className="space-y-5">
      {/* Simple Token Search Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#2E3847] bg-[#1A2029] p-4 sm:flex-row sm:items-center">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchTokenQueue(tokenInput);
          }}
          className="flex flex-1 gap-2"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
              placeholder="Enter token (e.g., ZYD-402)"
              className="w-full rounded-xl border border-[#364152] bg-[#141920] py-3 pl-10 pr-4 text-sm font-semibold uppercase text-white placeholder:font-normal placeholder:normal-case placeholder:text-slate-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="btn-press rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-5 py-3 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-60"
          >
            {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : "Check"}
          </button>
        </form>

        <button
          onClick={() => setShowDoctorPicker((v) => !v)}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#364152] bg-[#222A36] px-4 py-3 text-sm font-semibold text-slate-200 transition hover:border-[#14B8A6] hover:text-white"
        >
          <Stethoscope className="h-4 w-4 text-[#14B8A6]" />
          Pick Doctor
          {showDoctorPicker ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Expandable Doctor Quick-Picker */}
      {showDoctorPicker && (
        <div className="grid gap-2 rounded-2xl border border-[#2E3847] bg-[#1A2029] p-4 sm:grid-cols-2 lg:grid-cols-3">
          {doctors.map((doc) => (
            <button
              key={doc.id}
              onClick={() => fetchDoctorQueue(doc.id)}
              className="flex items-center justify-between rounded-xl border border-[#2E3847] bg-[#141920] px-3.5 py-3 text-left transition hover:border-[#14B8A6]"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">{doc.name}</p>
                <p className="truncate text-xs text-slate-400">{doc.department}</p>
              </div>
              <span className="ml-2 shrink-0 rounded-full bg-[#222A36] px-2.5 py-1 text-[11px] font-semibold text-teal-300">
                {doc.active_waiting_count} waiting
              </span>
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Calm, Read-Only Patient Status Card */}
      {queueStatus && (
        <div className="glass-panel animate-scale-in rounded-3xl p-6 sm:p-8">
          {/* Read-only Delay Notice (only shown when Hospital/Admin delays the doctor) */}
          {queueStatus.doctor.delay_mins > 0 && (
            <div
              role="status"
              className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/15 p-4"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              <div>
                <p className="text-sm font-bold text-amber-200">
                  Hospital Update: Running +{queueStatus.doctor.delay_mins} mins behind schedule
                </p>
                <p className="mt-0.5 text-xs text-slate-200">
                  Your estimated wait time and reminder alert have been updated automatically by the hospital desk.
                </p>
              </div>
            </div>
          )}

          {/* Top Row: Token & Doctor */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-block rounded-lg bg-[#0D9488]/20 px-3 py-1 text-xs font-bold tracking-wider text-[#14B8A6]">
                  TOKEN {queueStatus.token.token_number}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live
                </span>
              </div>
              <h2 className="mt-2 text-2xl font-extrabold text-white">
                {queueStatus.token.patient_name}
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                {queueStatus.doctor.name} · {queueStatus.doctor.room_number}
              </p>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Estimated Wait
              </p>
              <p className="animate-gradient-flow mt-0.5 bg-gradient-to-r from-cyan-300 via-emerald-300 to-violet-400 bg-clip-text text-4xl font-extrabold tracking-tight text-transparent">
                {formatWait(queueStatus.predicted_wait_mins)}
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400 sm:justify-end">
                <Clock className="h-3.5 w-3.5" />
                Expected call around {queueStatus.estimated_call_time}
              </p>
            </div>
          </div>

          {/* Clean Visual Progress Bar with Shimmer Sweep */}
          <div className="mt-8 space-y-2.5">
            <div className="h-4 w-full overflow-hidden rounded-full bg-[#242E3D] p-0.5">
              <div
                className="progress-shimmer glow-teal h-full rounded-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-violet-400 transition-all duration-700"
                style={{ width: `${queueStatus.progress_percent}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-2 font-semibold text-white">
                <Users className="h-4 w-4 text-[#14B8A6]" />
                {queueStatus.patients_ahead === 0
                  ? "You are next!"
                  : `${queueStatus.patients_ahead} patient(s) ahead of you`}
              </span>
              <span className="text-slate-400">
                Now serving{" "}
                <strong className="text-white">
                  {queueStatus.current_token_serving || "Ready"}
                </strong>
              </span>
            </div>
          </div>

          {/* Patient's Own 15-Minute Before Appointment Mobile Alert Box */}
          <div className="mt-7 rounded-2xl border border-[#2E3847] bg-[#141920] p-4 sm:p-5">
            {savedAlert && !editingPhone ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
                      <CheckCircle2 className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">
                        Alert set for {savedAlert.mobile_number}
                      </p>
                      <p className="text-xs text-slate-400">
                        We&apos;ll notify you{" "}
                        <strong className="text-emerald-300">15 mins before</strong>{" "}
                        your turn ·{" "}
                        {savedAlert.scheduled_alert_time === "Send Now"
                          ? "Ready to send shortly"
                          : `Scheduled around ${savedAlert.scheduled_alert_time}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowPreviewMsg((v) => !v)}
                      className="rounded-lg bg-[#222A36] px-3 py-1.5 text-xs font-semibold text-teal-300 hover:bg-[#2E3847]"
                    >
                      {showPreviewMsg ? "Hide SMS" : "Preview SMS"}
                    </button>
                    <button
                      onClick={() => {
                        setPhoneInput(
                          savedAlert.mobile_number
                            .replace(/\+91\s?/, "")
                            .replace(/\s/g, "")
                        );
                        setEditingPhone(true);
                      }}
                      className="rounded-lg bg-[#222A36] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
                    >
                      Change
                    </button>
                    <button
                      onClick={handleRemoveAlert}
                      className="rounded-lg px-2 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/15"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                {showPreviewMsg && (
                  <div className="rounded-xl border border-teal-500/30 bg-teal-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-teal-100">
                    <strong className="text-teal-300">WhatsApp / SMS preview:</strong>{" "}
                    {savedAlert.preview_message}
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubscribeAlert} className="space-y-3">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-[#14B8A6]" />
                  <p className="text-sm font-bold text-white">
                    Get notified 15 minutes before your turn
                  </p>
                </div>
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <div className="relative flex flex-1 items-center overflow-hidden rounded-xl border border-[#364152] bg-[#1A2029] focus-within:border-[#14B8A6]">
                    <span className="flex items-center gap-1.5 border-r border-[#2E3847] px-3 py-2.5 text-xs font-bold text-slate-300">
                      <Phone className="h-3.5 w-3.5 text-[#14B8A6]" />
                      +91
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      required
                      maxLength={12}
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="Enter 10-digit mobile number"
                      className="w-full border-0 bg-transparent px-3.5 py-2.5 text-sm font-semibold text-white placeholder:font-normal placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={alertSaving}
                    className="btn-press inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-60"
                  >
                    <Bell className="h-4 w-4" />
                    {alertSaving ? "Saving..." : "Notify Me"}
                  </button>
                  {savedAlert && (
                    <button
                      type="button"
                      onClick={() => setEditingPhone(false)}
                      className="rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-400 hover:text-white"
                    >
                      Cancel
                    </button>
                  )}
                </div>
                {alertError && (
                  <p className="text-xs font-medium text-rose-300">{alertError}</p>
                )}
              </form>
            )}
          </div>

          {/* Patient Read-Only Utility Row */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#2E3847] pt-5">
            <button
              onClick={() => fetchTokenQueue(activeToken)}
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 transition hover:text-[#14B8A6]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Auto-updates every 10s · Refresh now
            </button>

            <button
              onClick={() => setShowFullLine((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#364152] bg-[#222A36] px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#14B8A6] hover:text-white sm:text-sm"
            >
              {showFullLine ? "Hide Queue" : `See Line (${queueStatus.queue_preview.length})`}
              {showFullLine ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Collapsible Read-Only Queue Line */}
          {showFullLine && (
            <div className="mt-4 space-y-2 border-t border-[#2E3847] pt-4">
              {queueStatus.queue_preview.map((tok) => {
                const isSelected = tok.token_number === queueStatus.token.token_number;
                const isServing = tok.status === "Serving";
                return (
                  <div
                    key={tok.id}
                    className={`flex w-full items-center justify-between rounded-xl px-4 py-3 ${
                      isSelected
                        ? "bg-[#0D9488]/20 ring-1 ring-[#14B8A6]"
                        : "bg-[#141920]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-white">
                        {tok.token_number}
                      </span>
                      <span className="text-sm text-slate-300">
                        {isSelected ? `${tok.patient_name} (You)` : "Patient"}
                      </span>
                      {tok.priority_type !== "Normal" && (
                        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          {tok.priority_type}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-[#14B8A6]">
                      {isServing ? "Serving now" : formatWait(tok.predicted_wait_mins)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
