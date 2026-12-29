"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  FilePlus2,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  PhoneCall,
  Pill,
  Play,
  RefreshCw,
  Search,
  SkipForward,
  Stethoscope,
  UserRound,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { useAppPreferences } from "@/components/AppPreferences";
import { CarePlusLogo } from "@/components/CarePlusLogo";
import { LanguageSelector } from "@/components/LanguageSelector";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Alert, Dialog, DialogCloseButton, EmptyState } from "@/components/ui";
import { portalApi, type AuthUser } from "@/lib/portal-api";

type Section =
  | "dashboard"
  | "queue"
  | "waiting"
  | "consulting"
  | "completed"
  | "patients"
  | "history"
  | "prescriptions";

const NAV: Array<{ id: Section; label: string; icon: typeof LayoutDashboard }> = [
  { id: "dashboard", label: "Overview", icon: LayoutDashboard },
  { id: "queue", label: "Today's Queue", icon: Clock },
  { id: "waiting", label: "Waiting Room", icon: Users },
  { id: "consulting", label: "In Consultation", icon: Stethoscope },
  { id: "completed", label: "Completed", icon: CheckCircle2 },
  { id: "patients", label: "Patient Charts", icon: ClipboardList },
  { id: "history", label: "Consult Notes", icon: FilePlus2 },
  { id: "prescriptions", label: "Prescriptions", icon: Pill },
];

const STATUS_STYLE: Record<string, string> = {
  Waiting: "pill-warn",
  Consulting: "pill-info",
  Completed: "pill-ok",
  Skipped: "pill-warn",
  Cancelled: "pill-err",
};

export default function DoctorDashboardPage() {
  const { t } = useAppPreferences();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [section, setSection] = useState<Section>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [dash, setDash] = useState<any>(null);
  const [queue, setQueue] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [consultations, setConsultations] = useState<any[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [toast, setToast] = useState<{ ok: boolean; msg: string } | null>(null);

  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  const [consultAppt, setConsultAppt] = useState<any>(null);
  const [symptoms, setSymptoms] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [notes, setNotes] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [medicines, setMedicines] = useState([
    { medicine_name: "", dosage: "", frequency: "", duration: "", instructions: "" },
  ]);

  const notify = (ok: boolean, msg: string) => {
    setToast({ ok, msg });
    setTimeout(() => setToast(null), 5000);
  };

  const refreshData = useCallback(async () => {
    try {
      const [d, q, p, c, rx] = await Promise.all([
        portalApi.doctorDashboard(),
        portalApi.doctorQueue(),
        portalApi.doctorPatients(),
        portalApi.doctorConsultations(),
        portalApi.doctorPrescriptions(),
      ]);
      setDash(d);
      setQueue(q);
      setPatients(p);
      setConsultations(c);
      setPrescriptions(rx);
    } catch {
      // handled
    }
  }, []);

  useEffect(() => {
    portalApi
      .me()
      .then((res) => {
        if (res.user.role !== "doctor") {
          router.replace("/login?role=doctor");
          return;
        }
        setUser(res.user);
        setChecking(false);
        refreshData();
      })
      .catch(() => router.replace("/login?role=doctor"));
  }, [router, refreshData]);

  useEffect(() => {
    if (!user) return;
    const poll = () => {
      if (document.visibilityState === "visible") refreshData();
    };
    const t = setInterval(poll, 30000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [user, refreshData]);

  const runQueueAction = async (fn: () => Promise<any>, okMsg: string) => {
    try {
      const res = await fn();
      notify(true, res?.called_token ? `Now calling ${res.called_token}` : okMsg);
      await refreshData();
    } catch (err) {
      notify(false, err instanceof Error ? err.message : "Action failed");
    }
  };

  const openPatientDetail = async (patientDbId: number) => {
    try {
      const detail = await portalApi.doctorPatientDetail(patientDbId);
      setSelectedPatient(detail);
    } catch (err) {
      notify(false, err instanceof Error ? err.message : "Cannot load record");
    }
  };

  const submitConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consultAppt) return;
    try {
      const validMeds = medicines.filter((m) => m.medicine_name.trim());
      await portalApi.saveConsultation({
        appointment_id: consultAppt.appointment_id,
        symptoms,
        diagnosis,
        consultation_notes: notes,
        follow_up_date: followUp || undefined,
        medicines: validMeds,
      });
      setConsultAppt(null);
      setSymptoms("");
      setDiagnosis("");
      setNotes("");
      setFollowUp("");
      setMedicines([
        { medicine_name: "", dosage: "", frequency: "", duration: "", instructions: "" },
      ]);
      notify(true, "Consultation & prescription saved to patient record.");
      await refreshData();
    } catch (err) {
      notify(false, err instanceof Error ? err.message : "Save failed");
    }
  };

  const handleLogout = async () => {
    await portalApi.logout();
    router.replace("/login?role=doctor");
  };

  const spotlightPatient = useMemo(() => {
    return (
      queue.find((q) => q.status === "Consulting") ||
      queue.find((q) => q.status === "Waiting") ||
      null
    );
  }, [queue]);

  const filteredQueue = useMemo(() => {
    let base = queue;
    if (section === "waiting") base = base.filter((q) => q.status === "Waiting");
    else if (section === "consulting") base = base.filter((q) => q.status === "Consulting");
    else if (section === "completed") base = base.filter((q) => q.status === "Completed");
    else if (statusFilter !== "All") base = base.filter((q) => q.status === statusFilter);

    const q = search.trim().toLowerCase();
    if (q) {
      base = base.filter(
        (item) =>
          String(item.patient_name || "").toLowerCase().includes(q) ||
          String(item.token_label || "").toLowerCase().includes(q) ||
          String(item.patient_code || "").toLowerCase().includes(q)
      );
    }
    return base;
  }, [queue, section, statusFilter, search]);

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-ink-muted">
        <RefreshCw className="mr-2 h-4 w-4 animate-spin text-accent" />
        Loading Clinical Workspace...
      </div>
    );
  }

  const kpis = [
    { label: t.doctor.totalPatients, val: dash?.stats?.total_today ?? 0, icon: Users },
    { label: t.doctor.waitingRoom, val: dash?.stats?.waiting ?? 0, icon: Clock },
    { label: t.doctor.inConsultation, val: dash?.stats?.consulting ?? 0, icon: HeartPulse },
    { label: t.doctor.completed, val: dash?.stats?.completed ?? 0, icon: CheckCircle2 },
    { label: t.doctor.cancelled, val: dash?.stats?.cancelled ?? 0, icon: XCircle },
  ];

  return (
    <div className="portal-canvas flex min-h-screen text-ink">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[2px] lg:hidden"
        />
      )}

      {/* Anchored Deep Petrol Clinical Sidebar */}
      <aside
        className={`sidebar-canvas fixed inset-y-0 left-0 z-40 flex h-[100dvh] w-64 max-w-[82vw] flex-col border-r border-sidebar-border p-4 text-sidebar-fg transition-transform lg:static lg:h-auto lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-6 flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <CarePlusLogo size="md" variant="mint" />
            <div>
              <p className="text-sm font-bold text-sidebar-fg">CarePlus Connect</p>
              <p className="text-xs font-medium text-sidebar-muted">
                {t.nav.clinicalCockpit}
              </p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
            className="btn-ghost p-1.5 text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-fg lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            const badgeCount =
              item.id === "queue"
                ? dash?.stats?.total_today ?? queue.length
                : item.id === "waiting"
                ? dash?.stats?.waiting
                : item.id === "consulting"
                ? dash?.stats?.consulting
                : item.id === "completed"
                ? dash?.stats?.completed
                : null;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setSection(item.id);
                  setSidebarOpen(false);
                }}
                aria-current={active ? "page" : undefined}
                className={`btn-ghost w-full justify-start px-3 py-2.5 ${
                  active
                    ? "bg-sidebar-active font-semibold text-sidebar-active-fg shadow-sm hover:bg-sidebar-active hover:text-sidebar-active-fg"
                    : "text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-fg"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.85} />
                <span className="truncate">{t.doctor.nav[item.id]}</span>
                {typeof badgeCount === "number" && badgeCount > 0 && (
                  <span
                    className={`font-clinical-mono ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      active ? "bg-white/20 text-sidebar-active-fg" : "bg-white/10 text-sidebar-muted"
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-4 rounded-xl border border-sidebar-border bg-white/5 p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent font-clinical-mono text-xs font-bold text-accent-fg">
              {(dash?.doctor?.name || user?.name || "DR")
                .replace("Dr. ", "")
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-sidebar-fg">
                {dash?.doctor?.name || user?.name}
              </p>
              <p className="truncate text-xs text-sidebar-muted">
                {dash?.doctor?.room_number || "OPD Block A"}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="btn-ghost mt-3 w-full border border-sidebar-border bg-white/5 py-2 text-xs font-semibold text-sidebar-muted hover:bg-white/10 hover:text-sidebar-fg"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t.nav.signOut}
          </button>
        </div>
      </aside>

      {/* Main Clinical Canvas */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-surface px-4 py-3 shadow-[0_1px_2px_rgba(21,62,53,0.05)] sm:px-6">
          <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open menu"
                className="btn-secondary h-9 min-h-0 w-9 shrink-0 p-0 lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-bold text-ink sm:text-base">
                    {dash?.doctor?.name || user?.name}
                  </p>
                  <span className="pill-ok hidden shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold sm:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                    {t.doctor.onDuty}
                  </span>
                </div>
                <p className="truncate text-xs text-ink-muted">
                  {dash?.doctor?.department} · {dash?.doctor?.room_number} ·{" "}
                  <span className="font-clinical-mono">
                    {new Date().toLocaleDateString("en-IN", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
              <LanguageSelector compact />
              <ThemeToggle />
              <button
                type="button"
                onClick={() =>
                  runQueueAction(
                    () => portalApi.callNextPatient(),
                    "Called next patient."
                  )
                }
                className="btn-primary h-9 min-h-0 flex-1 px-4 py-0 text-xs sm:flex-none"
              >
                <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                {t.doctor.callNext}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 overflow-x-hidden p-3.5 pb-24 sm:space-y-6 sm:p-6 lg:pb-8">
          {toast && (
            <Alert tone={toast.ok ? "ok" : "err"} className="animate-fade-in">
              {toast.msg}
            </Alert>
          )}

          {section === "dashboard" && (
            <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-5">
              {kpis.map((k, idx) => {
                const Icon = k.icon;
                const stripes = [
                  "kpi-stripe-petrol",
                  "kpi-stripe-amber",
                  "kpi-stripe-slate",
                  "kpi-stripe-sage",
                  "kpi-stripe-clay",
                ];
                return (
                  <div key={k.label} className={`clinical-card ${stripes[idx % stripes.length]} p-5 sm:p-6`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink-muted">
                          {k.label}
                        </p>
                        <p className="font-clinical-mono mt-2 text-2xl font-semibold text-ink sm:text-3xl">
                          {k.val}
                        </p>
                      </div>
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-accent-soft text-accent">
                        <Icon className="h-4 w-4" strokeWidth={1.9} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {["dashboard", "queue", "waiting", "consulting", "completed"].includes(
            section
          ) && (
            <div className="grid gap-6 xl:grid-cols-12">
              <div
                className={`clinical-card animate-fade-up p-6 ${
                  section === "dashboard" ? "xl:col-span-8" : "xl:col-span-12"
                }`}
              >
                <div className="mb-4 flex flex-col gap-3">
                  <div>
                    <h1 className="flex items-center gap-2 text-base font-bold text-ink sm:text-lg">
                      <Activity className="h-4 w-4 text-accent" aria-hidden="true" />
                      {section === "dashboard"
                        ? t.doctor.queueTitle
                        : t.doctor.nav[section]}
                    </h1>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {t.doctor.queueSub}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-full sm:w-72">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
                      <input
                        type="search"
                        aria-label="Search patient or token"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search patient / token..."
                        className="w-full rounded-full border py-2 pl-8 pr-3.5 text-xs"
                      />
                    </div>
                    {section === "queue" && (
                      <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        aria-label="Filter queue by status"
                        className="w-full rounded-full border px-3.5 py-2 text-xs font-medium sm:w-auto"
                      >
                        <option value="All">All Statuses</option>
                        <option value="Waiting">Waiting</option>
                        <option value="Consulting">Consulting</option>
                        <option value="Completed">Completed</option>
                        <option value="Skipped">Skipped</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    )}
                  </div>
                </div>

                {/* Mobile List */}
                <div className="space-y-3 md:hidden">
                  {filteredQueue.map((row) => (
                    <div
                      key={row.appointment_id}
                      className="rounded-xl border border-line bg-subtle p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="pill-info font-clinical-mono whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold">
                            {row.token_label}
                          </span>
                          <span className="font-clinical-mono text-xs text-ink-muted">
                            {row.appointment_time}
                          </span>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            STATUS_STYLE[row.status] || "pill-info"
                          }`}
                        >
                          {row.status}
                        </span>
                      </div>

                      <div className="mt-2.5">
                        <button
                          type="button"
                          onClick={() => openPatientDetail(row.patient_db_id)}
                          className="text-left text-sm font-semibold text-ink underline-offset-2 hover:text-accent hover:underline"
                        >
                          {row.patient_name}
                        </button>
                        <p className="font-clinical-mono mt-0.5 text-xs text-ink-muted">
                          {row.patient_code} · {row.age ?? "—"}y · {row.gender} · Wait{" "}
                          {row.waiting_duration_mins}m
                        </p>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        {row.status === "Waiting" && (
                          <button
                            type="button"
                            onClick={() =>
                              runQueueAction(
                                () => portalApi.startConsult(row.appointment_id),
                                "Consultation started."
                              )
                            }
                            className="btn-primary flex-1 px-3 py-2 text-xs"
                          >
                            Start
                          </button>
                        )}
                        {row.status === "Consulting" && (
                          <button
                            type="button"
                            onClick={() => setConsultAppt(row)}
                            className="btn-primary flex-1 px-3 py-2 text-xs"
                          >
                            Consult &amp; Rx
                          </button>
                        )}
                        {row.status === "Consulting" && (
                          <button
                            type="button"
                            onClick={() =>
                              runQueueAction(
                                () => portalApi.completeConsult(row.appointment_id),
                                "Marked completed."
                              )
                            }
                            className="btn-secondary px-3 py-2 text-xs"
                          >
                            Done
                          </button>
                        )}
                        {row.status === "Waiting" && (
                          <button
                            type="button"
                            onClick={() =>
                              runQueueAction(
                                () => portalApi.skipPatient(row.appointment_id),
                                "Moved to end of queue."
                              )
                            }
                            className="btn-secondary px-3 py-2 text-xs"
                          >
                            Skip
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {filteredQueue.length === 0 && (
                    <EmptyState
                      icon={<Clock className="h-5 w-5" aria-hidden="true" />}
                      title="No patients match this filter"
                      description="Try clearing the search query or switching to a different queue status."
                      className="my-2"
                    />
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                        <th className="py-3 pr-4">Token</th>
                        <th className="py-3 pr-4">Patient</th>
                        <th className="py-3 pr-4">Age / Sex</th>
                        <th className="py-3 pr-4">Time</th>
                        <th className="py-3 pr-4">Wait</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filteredQueue.map((row) => {
                        const isSpotlight = spotlightPatient?.appointment_id === row.appointment_id;
                        return (
                        <tr
                          key={row.appointment_id}
                          aria-current={isSpotlight ? "true" : undefined}
                          className={`transition-colors duration-150 ${
                            isSpotlight
                              ? "border-l-[3px] border-l-accent bg-accent-soft/60"
                              : "hover:bg-subtle"
                          }`}
                        >
                          <td className="py-3.5 pr-4">
                            <span className="pill-info font-clinical-mono inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold">
                              {row.token_label}
                            </span>
                          </td>
                          <td className="py-3.5 pr-4">
                            <button
                              type="button"
                              onClick={() => openPatientDetail(row.patient_db_id)}
                              className="text-left text-sm font-semibold text-ink underline-offset-2 hover:text-accent hover:underline"
                            >
                              {row.patient_name}
                            </button>
                            <p className="font-clinical-mono text-xs text-ink-muted">
                              {row.patient_code}
                              {row.reason ? ` · ${row.reason}` : ""}
                            </p>
                          </td>
                          <td className="font-clinical-mono py-3.5 pr-4 text-ink-muted">
                            {row.age ?? "—"}y · {row.gender}
                          </td>
                          <td className="font-clinical-mono py-3.5 pr-4 font-medium text-ink">
                            {row.appointment_time}
                          </td>
                          <td className="font-clinical-mono py-3.5 pr-4 font-semibold text-ink">
                            {row.waiting_duration_mins}m
                          </td>
                          <td className="py-3.5 pr-4">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                STATUS_STYLE[row.status] || "pill-info"
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                          <td className="py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {row.status === "Waiting" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    runQueueAction(
                                      () => portalApi.startConsult(row.appointment_id),
                                      "Consultation started."
                                    )
                                  }
                                  title="Start Consultation"
                                  aria-label="Start Consultation"
                                  className="btn-secondary btn-icon"
                                >
                                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                              {row.status === "Consulting" && (
                                <button
                                  type="button"
                                  onClick={() => setConsultAppt(row)}
                                  className="btn-primary h-8 min-h-0 px-3 py-0 text-xs"
                                >
                                  Consult &amp; Rx
                                </button>
                              )}
                              {row.status === "Consulting" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    runQueueAction(
                                      () => portalApi.completeConsult(row.appointment_id),
                                      "Marked completed."
                                    )
                                  }
                                  title="Complete"
                                  aria-label="Complete"
                                  className="btn-secondary btn-icon"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                              {row.status === "Waiting" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    runQueueAction(
                                      () => portalApi.skipPatient(row.appointment_id),
                                      "Moved to end of queue."
                                    )
                                  }
                                  title="Skip Patient"
                                  aria-label="Skip Patient"
                                  className="btn-secondary btn-icon"
                                >
                                  <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                              {row.status !== "Completed" &&
                                row.status !== "Cancelled" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      runQueueAction(
                                        () =>
                                          portalApi.doctorCancelAppt(
                                            row.appointment_id
                                          ),
                                        "Appointment cancelled."
                                      )
                                    }
                                    title="Cancel"
                                    aria-label="Cancel"
                                    className="btn-danger btn-icon"
                                  >
                                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                )}
                            </div>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {filteredQueue.length === 0 && (
                    <EmptyState
                      icon={<Clock className="h-5 w-5" aria-hidden="true" />}
                      title="No patients match this queue filter"
                      description="Try clearing the search query or switching to All statuses."
                      className="my-4"
                    />
                  )}
                </div>
              </div>

              {/* Active Patient Spotlight */}
              {section === "dashboard" && (
                <div className="clinical-card animate-fade-up flex flex-col justify-between p-6 xl:col-span-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="pill-info rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide">
                        {spotlightPatient?.status === "Consulting"
                          ? t.doctor.activePatient
                          : t.doctor.nextInQueue}
                      </span>
                      {spotlightPatient && (
                        <span className="font-clinical-mono text-xs font-medium text-ink-muted">
                          {spotlightPatient.appointment_time}
                        </span>
                      )}
                    </div>

                    {spotlightPatient ? (
                      <div className="mt-5 space-y-4">
                        <div className="flex items-center gap-3.5">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                            <UserRound className="h-6 w-6" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-clinical-mono text-xs font-semibold text-accent">
                              {spotlightPatient.token_label} ·{" "}
                              {spotlightPatient.patient_code}
                            </p>
                            <h2 className="truncate text-lg font-bold text-ink">
                              {spotlightPatient.patient_name}
                            </h2>
                            <p className="font-clinical-mono text-xs text-ink-muted">
                              {spotlightPatient.age ?? "—"} yrs ·{" "}
                              {spotlightPatient.gender}
                            </p>
                          </div>
                        </div>

                        <div className="rounded-lg border border-line bg-subtle p-4 text-xs">
                          <p className="font-semibold uppercase tracking-wide text-ink-muted">
                            {t.doctor.chiefReason}
                          </p>
                          <p className="mt-1 text-sm text-ink">
                            {spotlightPatient.reason || "Routine OPD consultation"}
                          </p>
                        </div>

                        <div className="grid gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              openPatientDetail(spotlightPatient.patient_db_id)
                            }
                            className="btn-secondary w-full"
                          >
                            {t.doctor.openChart}
                          </button>

                          {spotlightPatient.status === "Waiting" ? (
                            <button
                              type="button"
                              onClick={() =>
                                runQueueAction(
                                  () =>
                                    portalApi.startConsult(
                                      spotlightPatient.appointment_id
                                    ),
                                  "Consultation started."
                                )
                              }
                              className="btn-primary w-full"
                            >
                              {t.doctor.startConsult}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConsultAppt(spotlightPatient)}
                              className="btn-primary w-full"
                            >
                              {t.doctor.writeRx}
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="py-12 text-center">
                        <CheckCircle2 className="mx-auto h-10 w-10 text-status-ok-fg" />
                        <p className="mt-3 text-sm font-semibold text-ink">
                          {t.doctor.allCaughtUp}
                        </p>
                        <p className="mt-1 text-xs text-ink-muted">
                          {t.doctor.noWaiting}
                        </p>
                      </div>
                    )}
                  </div>

                  <p className="mt-6 border-t border-line pt-3 text-xs text-ink-muted">
                    All chart views &amp; updates are audit-logged.
                  </p>
                </div>
              )}
            </div>
          )}

          {section === "patients" && (
            <>
              <h1 className="sr-only">{t.doctor.nav.patients}</h1>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {patients.map((p) => (
                <button
                  key={p.id}
                  onClick={() => openPatientDetail(p.id)}
                  className="clinical-card-interactive p-6 text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft font-clinical-mono text-xs font-semibold text-accent">
                      {p.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {p.name}
                      </p>
                      <p className="font-clinical-mono text-xs text-ink-muted">
                        {p.patient_code} · {p.age ?? "—"}y · {p.gender}
                      </p>
                    </div>
                  </div>
                  <div className="pill-err mt-4 rounded-lg px-3 py-2 text-xs">
                    <strong>Allergies:</strong> {p.allergies}
                  </div>
                </button>
              ))}
              </div>
            </>
          )}

          {section === "history" && (
            <div className="clinical-card animate-fade-up space-y-3 p-6">
              <h1 className="text-base font-bold text-ink sm:text-lg">
                Saved Consultation History
              </h1>
              <div className="divide-y divide-line">
                {consultations.map((c) => (
                  <div key={c.id} className="py-3.5">
                    <div className="flex flex-wrap justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">
                        {c.patient_name}{" "}
                        <span className="font-clinical-mono text-xs text-accent">
                          ({c.patient_code})
                        </span>
                      </p>
                      <span className="font-clinical-mono text-xs text-ink-muted">
                        {c.created_at.slice(0, 10)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-status-ok-fg">
                      {c.diagnosis}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Symptoms: {c.symptoms}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === "prescriptions" && (
            <div className="clinical-card animate-fade-up p-6">
              <h1 className="mb-3 text-base font-bold text-ink sm:text-lg">
                Issued Prescriptions
              </h1>
              <div className="divide-y divide-line">
                {prescriptions.map((pr) => (
                  <div
                    key={pr.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-fg">
                        <Pill className="h-3.5 w-3.5" />
                      </div>
                      <span className="font-medium text-ink">
                        <strong>{pr.medicine_name}</strong>{" "}
                        <span className="font-clinical-mono">{pr.dosage}</span> —{" "}
                        {pr.frequency} ({pr.duration})
                      </span>
                    </div>
                    <span className="font-clinical-mono text-accent">
                      {pr.patient_name} ({pr.patient_code})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Patient Detail Dialog */}
      <Dialog
        open={Boolean(selectedPatient)}
        onClose={() => setSelectedPatient(null)}
        titleId="doctor-patient-dialog-title"
      >
        {selectedPatient && (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-clinical-mono text-xs font-semibold text-accent">
                  {selectedPatient.patient.patient_code}
                </p>
                <h3 id="doctor-patient-dialog-title" className="text-xl font-bold text-ink">
                  {selectedPatient.patient.name}
                </h3>
                <p className="font-clinical-mono text-xs text-ink-muted">
                  {selectedPatient.patient.age}y · {selectedPatient.patient.gender} ·{" "}
                  {selectedPatient.patient.phone}
                </p>
              </div>
              <DialogCloseButton onClose={() => setSelectedPatient(null)} />
            </div>
            <div className="mt-5 grid gap-3 text-xs sm:grid-cols-2">
              <Alert tone="err">
                <strong>Allergies:</strong> {selectedPatient.patient.allergies}
              </Alert>
              <div className="rounded-lg border border-line bg-subtle p-3.5 text-ink">
                <strong className="text-accent">Medical History:</strong>{" "}
                {selectedPatient.patient.medical_history}
              </div>
              <div className="rounded-lg border border-line bg-subtle p-3.5 text-ink sm:col-span-2">
                <strong className="text-accent">Current Medications:</strong>{" "}
                {selectedPatient.patient.current_medications}
              </div>
            </div>
            <h4 className="mt-5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Previous Consultations
            </h4>
            <div className="mt-2 space-y-2">
              {selectedPatient.consultations.map((c: any) => (
                <div
                  key={c.id}
                  className="rounded-lg border border-line bg-subtle p-3.5 text-xs"
                >
                  <p className="font-semibold text-ink">
                    {c.diagnosis}{" "}
                    <span className="font-clinical-mono text-ink-muted">
                      ({c.created_at.slice(0, 10)})
                    </span>
                  </p>
                  <p className="mt-1 text-ink-muted">{c.consultation_notes}</p>
                </div>
              ))}
              {selectedPatient.consultations.length === 0 && (
                <p className="text-xs text-ink-muted">
                  No prior consultations recorded.
                </p>
              )}
            </div>
          </>
        )}
      </Dialog>

      {/* Consultation & Rx Dialog */}
      <Dialog
        open={Boolean(consultAppt)}
        onClose={() => setConsultAppt(null)}
        titleId="doctor-consult-dialog-title"
      >
        {consultAppt && (
          <form onSubmit={submitConsultation} className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="pill-info font-clinical-mono rounded-md px-2 py-0.5 text-xs font-semibold">
                  {consultAppt.token_label}
                </span>
                <h3 id="doctor-consult-dialog-title" className="mt-1.5 text-lg font-bold text-ink">
                  Consultation — {consultAppt.patient_name}
                </h3>
              </div>
              <DialogCloseButton onClose={() => setConsultAppt(null)} />
            </div>
            <input
              required
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              placeholder="Symptoms (Subjective)"
              className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
            />
            <input
              required
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              placeholder="Diagnosis (Assessment)"
              className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
            />
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Clinical notes & care plan"
              rows={2}
              className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
            />
            <input
              type="date"
              value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              className="font-clinical-mono w-full rounded-lg border px-3.5 py-2.5 text-sm sm:w-56"
            />

            <div className="space-y-2.5 rounded-lg border border-line bg-subtle p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-ink">
                  Rx Prescription Medicines
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setMedicines([
                      ...medicines,
                      {
                        medicine_name: "",
                        dosage: "",
                        frequency: "",
                        duration: "",
                        instructions: "",
                      },
                    ])
                  }
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  + Add Medicine
                </button>
              </div>
              {medicines.map((m, i) => (
                <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <input
                    placeholder="Medicine"
                    value={m.medicine_name}
                    onChange={(e) =>
                      setMedicines(
                        medicines.map((x, idx) =>
                          idx === i ? { ...x, medicine_name: e.target.value } : x
                        )
                      )
                    }
                    className="rounded-lg border px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Dosage"
                    value={m.dosage}
                    onChange={(e) =>
                      setMedicines(
                        medicines.map((x, idx) =>
                          idx === i ? { ...x, dosage: e.target.value } : x
                        )
                      )
                    }
                    className="rounded-lg border px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Frequency"
                    value={m.frequency}
                    onChange={(e) =>
                      setMedicines(
                        medicines.map((x, idx) =>
                          idx === i ? { ...x, frequency: e.target.value } : x
                        )
                      )
                    }
                    className="rounded-lg border px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Duration"
                    value={m.duration}
                    onChange={(e) =>
                      setMedicines(
                        medicines.map((x, idx) =>
                          idx === i ? { ...x, duration: e.target.value } : x
                        )
                      )
                    }
                    className="rounded-lg border px-3 py-2 text-xs"
                  />
                </div>
              ))}
            </div>

            <button
              type="submit"
              className="btn-primary w-full py-3"
            >
              Save Consultation &amp; Generate Prescription
            </button>
          </form>
        )}
      </Dialog>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Doctor mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 lg:hidden"
      >
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: "dashboard" as Section, label: t.doctor.mobile.home, icon: LayoutDashboard },
            { id: "queue" as Section, label: t.doctor.mobile.queue, icon: Clock },
            { id: "waiting" as Section, label: t.doctor.mobile.waiting, icon: Users },
            { id: "patients" as Section, label: t.doctor.mobile.charts, icon: ClipboardList },
            { id: "prescriptions" as Section, label: t.doctor.mobile.rx, icon: Pill },
          ].map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                aria-current={active ? "page" : undefined}
                className={`btn-ghost flex-col gap-0.5 px-1 py-2 text-[10px] font-semibold ${
                  active ? "bg-accent-soft text-accent hover:bg-accent-soft hover:text-accent" : ""
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
