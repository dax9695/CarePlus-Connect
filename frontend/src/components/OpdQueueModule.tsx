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

  const [showDoctorPicker, setShowDoctorPicker] = useState<boolean>(false);
  const [showFullLine, setShowFullLine] = useState<boolean>(false);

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
      // ignore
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

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") fetchTokenQueue(activeToken, true);
    }, 30000);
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
    if (m <= 0) return "Your turn now";
    if (m < 60) return `${m} mins`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem === 0 ? `${h} hr` : `${h}h ${rem}m`;
  };

  return (
    <div className="space-y-6">
      <div className="clinical-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchTokenQueue(tokenInput);
          }}
          className="flex flex-1 gap-2"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
              placeholder="Enter token (e.g., ZYD-402)"
              className="font-clinical-mono w-full rounded-lg border py-2.5 pl-10 pr-4 text-sm font-medium uppercase placeholder:font-sans placeholder:normal-case"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="btn-press rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : "Check"}
          </button>
        </form>

        <button
          onClick={() => setShowDoctorPicker((v) => !v)}
          className="btn-press inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-subtle"
        >
          <Stethoscope className="h-4 w-4 text-accent" />
          Pick Doctor
          {showDoctorPicker ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>
      </div>

      {showDoctorPicker && (
        <div className="clinical-card grid gap-2.5 p-5 sm:grid-cols-2 lg:grid-cols-3">
          {doctors.map((doc) => (
            <button
              key={doc.id}
              onClick={() => fetchDoctorQueue(doc.id)}
              className="btn-press flex items-center justify-between rounded-lg border border-line bg-subtle px-3.5 py-3 text-left transition-colors hover:border-accent"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{doc.name}</p>
                <p className="truncate text-xs text-ink-muted">{doc.department}</p>
              </div>
              <span className="pill-info font-clinical-mono ml-2 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold">
                {doc.active_waiting_count}
              </span>
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="pill-err rounded-xl px-4 py-3 text-sm font-medium">
          {error}
        </div>
      )}

      {queueStatus && (
        <div className="clinical-card animate-fade-up p-6 sm:p-8">
          {queueStatus.doctor.delay_mins > 0 && (
            <div role="status" className="pill-err mb-6 flex items-start gap-3 rounded-xl p-4">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="text-sm font-semibold">
                  Running +{queueStatus.doctor.delay_mins} mins behind schedule
                </p>
                <p className="mt-0.5 text-xs opacity-90">
                  Your estimated wait time and reminder alert have been updated automatically.
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="pill-info font-clinical-mono inline-block rounded-md px-2.5 py-0.5 text-xs font-semibold">
                  TOKEN {queueStatus.token.token_number}
                </span>
                <span className="pill-ok inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  Live
                </span>
              </div>
              <h2 className="mt-2 text-2xl font-bold text-ink">
                {queueStatus.token.patient_name}
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                {queueStatus.doctor.name} · {queueStatus.doctor.room_number}
              </p>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                Estimated Wait
              </p>
              <p className="font-clinical-mono mt-1 text-4xl font-semibold text-accent">
                {formatWait(queueStatus.predicted_wait_mins)}
              </p>
              <p className="font-clinical-mono mt-1 flex items-center gap-1 text-xs text-ink-muted sm:justify-end">
                <Clock className="h-3.5 w-3.5" />
                Est. call {queueStatus.estimated_call_time}
              </p>
            </div>
          </div>

          <div className="mt-8 space-y-2.5">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-subtle">
              <div
                className="h-full rounded-full bg-accent transition-all duration-700"
                style={{ width: `${queueStatus.progress_percent}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-2 font-medium text-ink">
                <Users className="h-4 w-4 text-accent" />
                {queueStatus.patients_ahead === 0
                  ? "You are next!"
                  : `${queueStatus.patients_ahead} patient(s) ahead`}
              </span>
              <span className="text-ink-muted">
                Serving{" "}
                <strong className="font-clinical-mono text-ink">
                  {queueStatus.current_token_serving || "Ready"}
                </strong>
              </span>
            </div>
          </div>

          <div className="mt-7 rounded-xl border border-line bg-subtle p-5">
            {savedAlert && !editingPhone ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-fg">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-clinical-mono text-sm font-semibold text-ink">
                        Alert set for {savedAlert.mobile_number}
                      </p>
                      <p className="text-xs text-ink-muted">
                        Reminder 15 mins before your turn ·{" "}
                        {savedAlert.scheduled_alert_time === "Send Now"
                          ? "Ready to send shortly"
                          : `Around ${savedAlert.scheduled_alert_time}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowPreviewMsg((v) => !v)}
                      className="btn-press rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink"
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
                      className="btn-press rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
                    >
                      Change
                    </button>
                    <button
                      onClick={handleRemoveAlert}
                      className="btn-press rounded-lg px-2 py-1.5 text-xs font-semibold text-status-err-fg hover:bg-status-err"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                {showPreviewMsg && (
                  <div className="pill-info rounded-lg px-3.5 py-2.5 text-xs leading-relaxed">
                    <strong>SMS Preview:</strong> {savedAlert.preview_message}
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubscribeAlert} className="space-y-3">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-accent" />
                  <p className="text-sm font-semibold text-ink">
                    Get notified 15 minutes before your turn
                  </p>
                </div>
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <div className="relative flex flex-1 items-center overflow-hidden rounded-lg border border-line-strong bg-surface">
                    <span className="font-clinical-mono flex items-center gap-1.5 border-r border-line px-3 py-2 text-xs font-semibold text-ink-muted">
                      <Phone className="h-3.5 w-3.5 text-accent" />
                      +91
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      required
                      maxLength={12}
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="font-clinical-mono w-full border-0 bg-transparent px-3.5 py-2 text-sm font-medium focus:outline-none focus:ring-0"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={alertSaving}
                    className="btn-press inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover disabled:opacity-60"
                  >
                    <Bell className="h-4 w-4" />
                    {alertSaving ? "Saving..." : "Notify Me"}
                  </button>
                  {savedAlert && (
                    <button
                      type="button"
                      onClick={() => setEditingPhone(false)}
                      className="rounded-lg px-3 py-2 text-xs font-semibold text-ink-muted hover:text-ink"
                    >
                      Cancel
                    </button>
                  )}
                </div>
                {alertError && (
                  <p className="text-xs font-medium text-status-err-fg">{alertError}</p>
                )}
              </form>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <button
              onClick={() => fetchTokenQueue(activeToken)}
              className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted transition-colors hover:text-accent"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Auto-updates every 10s · Refresh now
            </button>

            <button
              onClick={() => setShowFullLine((v) => !v)}
              className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-subtle"
            >
              {showFullLine
                ? "Hide Queue"
                : `See Line (${queueStatus.queue_preview.length})`}
              {showFullLine ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          </div>

          {showFullLine && (
            <div className="mt-4 divide-y divide-line border-t border-line pt-2">
              {queueStatus.queue_preview.map((tok) => {
                const isSelected = tok.token_number === queueStatus.token.token_number;
                const isServing = tok.status === "Serving";
                return (
                  <div
                    key={tok.id}
                    className={`flex w-full items-center justify-between px-3 py-3.5 ${
                      isSelected ? "rounded-lg bg-accent-soft/60" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-clinical-mono text-sm font-semibold text-ink">
                        {tok.token_number}
                      </span>
                      <span className="text-sm text-ink-muted">
                        {isSelected ? `${tok.patient_name} (You)` : "Patient"}
                      </span>
                      {tok.priority_type !== "Normal" && (
                        <span className="pill-warn rounded-full px-2 py-0.5 text-[10px] font-semibold">
                          {tok.priority_type}
                        </span>
                      )}
                    </div>
                    <span className="font-clinical-mono text-xs font-semibold text-accent">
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
