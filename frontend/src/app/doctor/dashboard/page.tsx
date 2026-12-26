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
  Sparkles,
  Stethoscope,
  UserRound,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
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
  Waiting: "bg-amber-500/15 text-amber-300 ring-amber-400/30",
  Consulting: "bg-sky-500/20 text-sky-300 ring-sky-400/40",
  Completed: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30",
  Skipped: "bg-violet-500/20 text-violet-300 ring-violet-400/30",
  Cancelled: "bg-rose-500/15 text-rose-300 ring-rose-400/30",
};

export default function DoctorDashboardPage() {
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

  // Patient clinical detail & Consultation modal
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
        portalApi.doctorQueue({ search }),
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
  }, [search]);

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
    const t = setInterval(refreshData, 10000);
    return () => clearInterval(t);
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
      notify(true, "Consultation & prescription saved to patient record!");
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
    return base;
  }, [queue, section, statusFilter]);

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-300">
        <RefreshCw className="mr-2 h-5 w-5 animate-spin text-rose-400" />
        Loading Clinical Workspace...
      </div>
    );
  }

  const kpis = [
    {
      label: "Total Patients",
      val: dash?.stats?.total_today ?? 0,
      icon: Users,
      bar: "from-sky-500 to-blue-600",
      iconBg: "from-sky-500 to-blue-600",
      text: "text-sky-300",
    },
    {
      label: "Waiting Room",
      val: dash?.stats?.waiting ?? 0,
      icon: Clock,
      bar: "from-amber-400 to-orange-500",
      iconBg: "from-amber-400 to-orange-500",
      text: "text-amber-300",
    },
    {
      label: "In Consultation",
      val: dash?.stats?.consulting ?? 0,
      icon: HeartPulse,
      bar: "from-rose-500 to-red-600",
      iconBg: "from-rose-500 to-red-600",
      text: "text-rose-300",
    },
    {
      label: "Completed",
      val: dash?.stats?.completed ?? 0,
      icon: CheckCircle2,
      bar: "from-emerald-400 to-teal-500",
      iconBg: "from-emerald-400 to-teal-500",
      text: "text-emerald-300",
    },
    {
      label: "Cancelled",
      val: dash?.stats?.cancelled ?? 0,
      icon: XCircle,
      bar: "from-violet-500 to-fuchsia-500",
      iconBg: "from-violet-500 to-fuchsia-500",
      text: "text-violet-300",
    },
  ];

  return (
    <div className="relative flex min-h-screen overflow-x-hidden">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/70 lg:hidden"
        />
      )}

      {/* Real-World Clinical Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-[100dvh] w-64 max-w-[82vw] flex-col border-r border-white/10 bg-[#0A1322] p-4 transition-transform lg:static lg:h-auto lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand with Medical Cross Red + Royal Blue */}
        <div className="mb-6 flex items-center justify-between px-2">
          <div className="flex items-center gap-3">
            <div className="glow-crimson flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 via-red-500 to-orange-500 text-white">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold tracking-tight text-white">
                CarePlus <span className="text-rose-400">Connect</span>
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                Clinical Cockpit
              </p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="text-slate-400 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            const badgeCount =
              item.id === "waiting"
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
                className={`btn-press flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                  active
                    ? "glow-blue bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 text-white"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
                {typeof badgeCount === "number" && badgeCount > 0 && (
                  <span
                    className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                      active
                        ? "bg-white/25 text-white"
                        : item.id === "consulting"
                        ? "bg-rose-500/25 text-rose-300"
                        : "bg-white/10 text-slate-300"
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Doctor Profile Chip */}
        <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 text-xs font-extrabold text-white">
              {(dash?.doctor?.name || user?.name || "DR")
                .replace("Dr. ", "")
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-white">
                {dash?.doctor?.name || user?.name}
              </p>
              <p className="truncate text-[10px] text-slate-400">
                {dash?.doctor?.room_number || "OPD Block A"}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/15 py-2 text-xs font-bold text-rose-300 transition hover:bg-rose-500/25"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Clinical Canvas */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Crisp Top Header Bar */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 bg-[#0B1322]/95 px-3 py-3 sm:gap-3 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="shrink-0 rounded-lg p-2 text-slate-300 hover:bg-white/10 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-sm font-extrabold text-white sm:text-lg">
                  {dash?.doctor?.name || user?.name}
                </h2>
                <span className="hidden shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 sm:inline-flex">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  On Duty · Live
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-400 sm:text-xs">
                {dash?.doctor?.department} · {dash?.doctor?.room_number} ·{" "}
                {new Date().toLocaleDateString("en-IN", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}
              </p>
            </div>
          </div>

          <div className="flex w-full items-center justify-end gap-2 sm:w-auto sm:gap-2.5">
            <ThemeToggle />
            <button
              onClick={() =>
                runQueueAction(
                  () => portalApi.callNextPatient(),
                  "Called next patient!"
                )
              }
              className="btn-press glow-crimson inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 via-red-500 to-orange-500 px-3.5 py-2.5 text-xs font-extrabold text-white transition hover:brightness-110 sm:flex-none sm:px-5 sm:text-sm"
            >
              <PhoneCall className="h-4 w-4" />
              CALL NEXT
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 p-3 pb-24 sm:space-y-6 sm:p-6 lg:pb-8">
          {toast && (
            <div
              className={`animate-scale-in flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold ${
                toast.ok
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                  : "border-rose-500/40 bg-rose-500/15 text-rose-200"
              }`}
            >
              {toast.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              )}
              {toast.msg}
            </div>
          )}

          {/* Editorial Clinical Welcome Banner + 5 Rich 3D KPI Cards */}
          {section === "dashboard" && (
            <div className="space-y-4 sm:space-y-5">
              <div className="card-3d animate-fade-up relative min-h-[164px] overflow-hidden rounded-2xl sm:min-h-[192px] sm:rounded-3xl">
                <img
                  src="/images/portal-doctor.jpg"
                  alt="CarePlus specialist doctor in modern clinic"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#081526]/95 via-[#081526]/82 to-[#081526]/35 sm:via-[#081526]/70 sm:to-transparent" />
                <div className="relative flex flex-col justify-center p-4 sm:p-8">
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-rose-500/25 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-rose-200">
                    <HeartPulse className="h-3 w-3" />
                    {dash?.doctor?.department || "Outpatient Clinic"}
                  </span>
                  <h3 className="mt-2 text-lg font-extrabold leading-snug text-white sm:text-2xl">
                    Ready for Today&apos;s OPD, {dash?.doctor?.name || user?.name}
                  </h3>
                  <p className="mt-1 max-w-lg text-xs leading-relaxed text-slate-200 sm:text-sm">
                    Call next patient safely with zero duplicate consultations, review authorized histories, and issue instant digital prescriptions.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
              {kpis.map((k, idx) => {
                const Icon = k.icon;
                return (
                  <div
                    key={k.label}
                    style={{ animationDelay: `${idx * 40}ms` }}
                    className={`card-3d animate-scale-in relative overflow-hidden rounded-2xl p-3.5 sm:p-5 ${
                      idx === 0 ? "col-span-2 sm:col-span-1" : ""
                    }`}
                  >
                    <div
                      className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${k.bar}`}
                    />
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-400 sm:text-[11px]">
                          {k.label}
                        </p>
                        <p
                          className={`tabular-nums mt-1.5 text-2xl font-extrabold sm:mt-2 sm:text-3xl ${k.text}`}
                        >
                          {k.val}
                        </p>
                      </div>
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br sm:h-10 sm:w-10 ${k.iconBg} text-white shadow-md`}
                      >
                        <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                      </div>
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          )}

          {/* Split Clinical Workspace (Queue Left + Active Patient Spotlight Right) */}
          {["dashboard", "queue", "waiting", "consulting", "completed"].includes(
            section
          ) && (
            <div className="grid gap-5 xl:grid-cols-12">
              {/* LEFT: OPD Queue Timeline Table */}
              <div
                className={`card-3d animate-fade-up rounded-3xl p-5 ${
                  section === "dashboard" ? "xl:col-span-8" : "xl:col-span-12"
                }`}
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="flex items-center gap-2 text-base font-extrabold text-white">
                      <Activity className="h-4 w-4 text-rose-400" />
                      {section === "dashboard"
                        ? "Today's Live OPD Queue"
                        : NAV.find((n) => n.id === section)?.label}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Click any patient name to open their full clinical chart & history.
                    </p>
                  </div>

                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                    {section === "queue" && (
                      <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full rounded-xl border px-3 py-2 text-xs font-semibold sm:w-auto"
                      >
                        <option value="All">All Statuses</option>
                        <option value="Waiting">Waiting</option>
                        <option value="Consulting">Consulting</option>
                        <option value="Completed">Completed</option>
                        <option value="Skipped">Skipped</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    )}
                    <div className="relative w-full sm:w-auto">
                      <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search patient / token..."
                        className="w-full rounded-xl border py-2 pl-8 pr-3 text-xs sm:w-56"
                      />
                    </div>
                  </div>
                </div>

                {/* Mobile Card List (Zero Horizontal Scroll on Phones!) */}
                <div className="space-y-3 md:hidden">
                  {filteredQueue.map((row) => (
                    <div
                      key={row.appointment_id}
                      className={`rounded-2xl border p-3.5 ${
                        row.status === "Consulting"
                          ? "border-sky-400/40 bg-sky-500/10"
                          : "border-white/10 bg-[#141920]/70"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`tabular-nums inline-flex rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                              row.status === "Consulting"
                                ? "bg-gradient-to-r from-rose-500 to-orange-500 text-white"
                                : "bg-sky-500/15 text-sky-300"
                            }`}
                          >
                            {row.token_label}
                          </span>
                          <span className="tabular-nums text-[11px] font-semibold text-slate-300">
                            {row.appointment_time}
                          </span>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ring-1 ring-inset ${
                            STATUS_STYLE[row.status] ||
                            "bg-white/10 text-white ring-white/20"
                          }`}
                        >
                          {row.status}
                        </span>
                      </div>

                      <div className="mt-2.5">
                        <button
                          onClick={() => openPatientDetail(row.patient_db_id)}
                          className="text-left text-sm font-extrabold text-white transition hover:text-sky-300"
                        >
                          {row.patient_name}
                        </button>
                        <p className="tabular-nums mt-0.5 text-[11px] text-slate-400">
                          {row.patient_code} · {row.age ?? "—"}y · {row.gender} · Wait:{" "}
                          <span className="font-bold text-amber-300">
                            {row.waiting_duration_mins}m
                          </span>
                        </p>
                        {row.reason && (
                          <p className="mt-1 text-[11px] text-slate-300">
                            Reason: {row.reason}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        {row.status === "Waiting" && (
                          <button
                            onClick={() =>
                              runQueueAction(
                                () => portalApi.startConsult(row.appointment_id),
                                "Consultation started."
                              )
                            }
                            className="btn-press inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-500/20 px-3 py-2 text-xs font-bold text-sky-300"
                          >
                            <Play className="h-3.5 w-3.5" />
                            Start
                          </button>
                        )}
                        {row.status === "Consulting" && (
                          <button
                            onClick={() => setConsultAppt(row)}
                            className="btn-press inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-2 text-xs font-bold text-white"
                          >
                            Consult & Rx
                          </button>
                        )}
                        {row.status === "Consulting" && (
                          <button
                            onClick={() =>
                              runQueueAction(
                                () => portalApi.completeConsult(row.appointment_id),
                                "Marked completed."
                              )
                            }
                            className="btn-press inline-flex items-center justify-center gap-1 rounded-xl bg-teal-500/20 px-3 py-2 text-xs font-bold text-teal-300"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Done
                          </button>
                        )}
                        {row.status === "Waiting" && (
                          <button
                            onClick={() =>
                              runQueueAction(
                                () => portalApi.skipPatient(row.appointment_id),
                                "Patient moved to end of queue."
                              )
                            }
                            className="btn-press inline-flex items-center justify-center gap-1 rounded-xl bg-amber-500/20 px-3 py-2 text-xs font-bold text-amber-300"
                          >
                            <SkipForward className="h-3.5 w-3.5" />
                            Skip
                          </button>
                        )}
                        {row.status !== "Completed" &&
                          row.status !== "Cancelled" && (
                            <button
                              onClick={() =>
                                runQueueAction(
                                  () => portalApi.doctorCancelAppt(row.appointment_id),
                                  "Appointment cancelled."
                                )
                              }
                              aria-label="Cancel appointment"
                              className="btn-press inline-flex items-center justify-center rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-300"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                            </button>
                          )}
                      </div>
                    </div>
                  ))}
                  {filteredQueue.length === 0 && (
                    <div className="py-10 text-center text-sm text-slate-400">
                      No patients match this queue filter.
                    </div>
                  )}
                </div>

                {/* Desktop / Tablet Full Data Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[700px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                        <th className="py-3 pr-3">Token</th>
                        <th className="py-3 pr-3">Patient</th>
                        <th className="py-3 pr-3">Age / Sex</th>
                        <th className="py-3 pr-3">Time</th>
                        <th className="py-3 pr-3">Wait</th>
                        <th className="py-3 pr-3">Status</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredQueue.map((row) => (
                        <tr
                          key={row.appointment_id}
                          className={`transition-colors hover:bg-white/5 ${
                            row.status === "Consulting" ? "bg-sky-500/5" : ""
                          }`}
                        >
                          <td className="tabular-nums py-3.5 pr-3">
                            <span
                              className={`inline-flex rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                                row.status === "Consulting"
                                  ? "bg-gradient-to-r from-rose-500 to-orange-500 text-white"
                                  : "bg-sky-500/15 text-sky-300"
                              }`}
                            >
                              {row.token_label}
                            </span>
                          </td>
                          <td className="py-3.5 pr-3">
                            <button
                              onClick={() => openPatientDetail(row.patient_db_id)}
                              className="text-left font-bold text-white transition hover:text-sky-300"
                            >
                              {row.patient_name}
                            </button>
                            <p className="tabular-nums text-[10px] text-slate-400">
                              {row.patient_code}
                              {row.reason ? ` · ${row.reason}` : ""}
                            </p>
                          </td>
                          <td className="tabular-nums py-3.5 pr-3 text-slate-300">
                            {row.age ?? "—"}y · {row.gender}
                          </td>
                          <td className="tabular-nums py-3.5 pr-3 font-semibold text-slate-200">
                            {row.appointment_time}
                          </td>
                          <td className="tabular-nums py-3.5 pr-3 font-bold text-amber-300">
                            {row.waiting_duration_mins}m
                          </td>
                          <td className="py-3.5 pr-3">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ring-inset ${
                                STATUS_STYLE[row.status] ||
                                "bg-white/10 text-white ring-white/20"
                              }`}
                            >
                              {row.status === "Consulting" && (
                                <span className="h-1.5 w-1.5 animate-ping rounded-full bg-sky-400" />
                              )}
                              {row.status}
                            </span>
                          </td>
                          <td className="py-3.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              {row.status === "Waiting" && (
                                <button
                                  onClick={() =>
                                    runQueueAction(
                                      () => portalApi.startConsult(row.appointment_id),
                                      "Consultation started."
                                    )
                                  }
                                  title="Start Consultation"
                                  className="btn-press rounded-lg bg-sky-500/20 p-1.5 text-sky-300 hover:bg-sky-500/35"
                                >
                                  <Play className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {row.status === "Consulting" && (
                                <button
                                  onClick={() => setConsultAppt(row)}
                                  className="btn-press rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-1.5 text-[11px] font-bold text-white hover:brightness-110"
                                >
                                  Consult & Rx
                                </button>
                              )}
                              {row.status === "Consulting" && (
                                <button
                                  onClick={() =>
                                    runQueueAction(
                                      () => portalApi.completeConsult(row.appointment_id),
                                      "Marked completed."
                                    )
                                  }
                                  title="Complete"
                                  className="btn-press rounded-lg bg-teal-500/20 p-1.5 text-teal-300 hover:bg-teal-500/35"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {row.status === "Waiting" && (
                                <button
                                  onClick={() =>
                                    runQueueAction(
                                      () => portalApi.skipPatient(row.appointment_id),
                                      "Patient moved to end of queue."
                                    )
                                  }
                                  title="Skip Patient"
                                  className="btn-press rounded-lg bg-amber-500/20 p-1.5 text-amber-300 hover:bg-amber-500/35"
                                >
                                  <SkipForward className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {row.status !== "Completed" &&
                                row.status !== "Cancelled" && (
                                  <button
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
                                    className="btn-press rounded-lg bg-rose-500/20 p-1.5 text-rose-300 hover:bg-rose-500/35"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                  </button>
                                )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {filteredQueue.length === 0 && (
                    <div className="py-12 text-center text-sm text-slate-400">
                      No patients match this queue filter.
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT: Active Patient Spotlight Card */}
              {section === "dashboard" && (
                <div className="card-3d animate-fade-up flex flex-col justify-between rounded-3xl p-5 xl:col-span-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-300">
                        <Sparkles className="h-3 w-3" />
                        {spotlightPatient?.status === "Consulting"
                          ? "Active Patient"
                          : "Next in Queue"}
                      </span>
                      {spotlightPatient && (
                        <span className="tabular-nums text-xs font-bold text-slate-400">
                          {spotlightPatient.appointment_time}
                        </span>
                      )}
                    </div>

                    {spotlightPatient ? (
                      <div className="mt-5 space-y-4">
                        <div className="flex items-center gap-3.5">
                          <div className="glow-crimson flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 text-lg font-extrabold text-white">
                            <UserRound className="h-7 w-7" />
                          </div>
                          <div className="min-w-0">
                            <p className="tabular-nums text-xs font-extrabold text-rose-400">
                              {spotlightPatient.token_label} ·{" "}
                              {spotlightPatient.patient_code}
                            </p>
                            <h4 className="truncate text-xl font-extrabold text-white">
                              {spotlightPatient.patient_name}
                            </h4>
                            <p className="tabular-nums text-xs text-slate-400">
                              {spotlightPatient.age ?? "—"} yrs ·{" "}
                              {spotlightPatient.gender}
                            </p>
                          </div>
                        </div>

                        <div className="rounded-2xl border border-white/10 bg-[#141920] p-4 text-xs text-slate-300">
                          <p className="font-bold uppercase tracking-wide text-sky-300">
                            Chief Visit Reason
                          </p>
                          <p className="mt-1 text-sm text-white">
                            {spotlightPatient.reason || "Routine OPD consultation"}
                          </p>
                        </div>

                        <div className="grid gap-2.5 pt-1">
                          <button
                            onClick={() =>
                              openPatientDetail(spotlightPatient.patient_db_id)
                            }
                            className="btn-press w-full rounded-xl border border-sky-500/40 bg-sky-500/15 py-2.5 text-xs font-bold text-sky-300 hover:bg-sky-500/25"
                          >
                            Open Full Medical Chart
                          </button>

                          {spotlightPatient.status === "Waiting" ? (
                            <button
                              onClick={() =>
                                runQueueAction(
                                  () =>
                                    portalApi.startConsult(
                                      spotlightPatient.appointment_id
                                    ),
                                  "Consultation started."
                                )
                              }
                              className="btn-press glow-blue w-full rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 py-3 text-sm font-bold text-white hover:brightness-110"
                            >
                              Start Consultation
                            </button>
                          ) : (
                            <button
                              onClick={() => setConsultAppt(spotlightPatient)}
                              className="btn-press glow-emerald w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 py-3 text-sm font-bold text-white hover:brightness-110"
                            >
                              Write Diagnosis & Prescription
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="py-12 text-center">
                        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
                        <p className="mt-3 text-sm font-bold text-white">
                          All caught up!
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          No patients waiting right now.
                        </p>
                      </div>
                    )}
                  </div>

                  <p className="mt-6 border-t border-white/10 pt-3 text-[11px] text-slate-400">
                    All record views & updates are audit-logged securely.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ASSIGNED PATIENT CHARTS */}
          {section === "patients" && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {patients.map((p, idx) => (
                <button
                  key={p.id}
                  onClick={() => openPatientDetail(p.id)}
                  style={{ animationDelay: `${idx * 60}ms` }}
                  className="card-3d animate-fade-up rounded-2xl p-5 text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-sm font-extrabold text-white">
                      {p.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-white">
                        {p.name}
                      </p>
                      <p className="tabular-nums text-xs text-sky-300">
                        {p.patient_code} · {p.age ?? "—"}y · {p.gender}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 rounded-xl bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                    <strong>Allergies:</strong> {p.allergies}
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* CONSULTATION HISTORY */}
          {section === "history" && (
            <div className="card-3d animate-fade-up space-y-3 rounded-3xl p-5">
              <h3 className="text-base font-extrabold text-white">
                Saved Consultation History
              </h3>
              {consultations.map((c) => (
                <div key={c.id} className="rounded-2xl bg-[#141920] p-4">
                  <div className="flex flex-wrap justify-between gap-2">
                    <p className="text-sm font-bold text-white">
                      {c.patient_name}{" "}
                      <span className="text-sky-300">({c.patient_code})</span>
                    </p>
                    <span className="tabular-nums text-xs text-slate-400">
                      {c.created_at.slice(0, 10)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-emerald-300">
                    {c.diagnosis}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Symptoms: {c.symptoms}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* PRESCRIPTIONS */}
          {section === "prescriptions" && (
            <div className="card-3d animate-fade-up space-y-2.5 rounded-3xl p-5">
              <h3 className="mb-2 text-base font-extrabold text-white">
                Issued Prescriptions
              </h3>
              {prescriptions.map((pr) => (
                <div
                  key={pr.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#141920] px-4 py-3 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/20 text-rose-300">
                      <Pill className="h-3.5 w-3.5" />
                    </div>
                    <span className="font-bold text-white">
                      {pr.medicine_name} {pr.dosage} — {pr.frequency} ({pr.duration})
                    </span>
                  </div>
                  <span className="text-sky-300">
                    {pr.patient_name} ({pr.patient_code})
                  </span>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Patient Detail Drawer */}
      {selectedPatient && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 animate-fade-in sm:items-center sm:p-4">
          <div className="card-3d max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl p-4 animate-scale-in sm:rounded-3xl sm:p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="tabular-nums text-xs font-bold text-rose-400">
                  {selectedPatient.patient.patient_code}
                </p>
                <h3 className="text-xl font-extrabold text-white">
                  {selectedPatient.patient.name}
                </h3>
                <p className="tabular-nums text-xs text-slate-400">
                  {selectedPatient.patient.age}y · {selectedPatient.patient.gender} ·{" "}
                  {selectedPatient.patient.phone}
                </p>
              </div>
              <button
                onClick={() => setSelectedPatient(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-2xl border border-rose-500/35 bg-rose-500/15 p-3.5 text-rose-100">
                <strong className="text-rose-300">⚠ Allergies:</strong>{" "}
                {selectedPatient.patient.allergies}
              </div>
              <div className="rounded-2xl bg-[#141920] p-3.5 text-slate-200">
                <strong className="text-sky-300">Medical History:</strong>{" "}
                {selectedPatient.patient.medical_history}
              </div>
              <div className="rounded-2xl bg-[#141920] p-3.5 text-slate-200 sm:col-span-2">
                <strong className="text-emerald-300">Current Medications:</strong>{" "}
                {selectedPatient.patient.current_medications}
              </div>
            </div>
            <h4 className="mt-5 text-xs font-bold uppercase tracking-wider text-slate-400">
              Previous Consultations
            </h4>
            <div className="mt-2 space-y-2">
              {selectedPatient.consultations.map((c: any) => (
                <div key={c.id} className="rounded-xl bg-[#141920] p-3.5 text-xs text-slate-200">
                  <p className="font-bold text-white">
                    {c.diagnosis} ({c.created_at.slice(0, 10)})
                  </p>
                  <p className="mt-0.5 text-slate-300">{c.consultation_notes}</p>
                </div>
              ))}
              {selectedPatient.consultations.length === 0 && (
                <p className="text-xs text-slate-400">No prior consultations recorded.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Consultation & Prescription Modal */}
      {consultAppt && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 animate-fade-in sm:items-center sm:p-4">
          <form
            onSubmit={submitConsultation}
            className="card-3d max-h-[90dvh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-t-3xl p-4 animate-scale-in sm:rounded-3xl sm:p-6"
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="rounded-md bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-300">
                  {consultAppt.token_label}
                </span>
                <h3 className="mt-1 text-lg font-extrabold text-white">
                  Consultation — {consultAppt.patient_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConsultAppt(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <input required value={symptoms} onChange={(e) => setSymptoms(e.target.value)} placeholder="Symptoms (Subjective)" className="w-full rounded-xl border px-3.5 py-2.5 text-sm" />
            <input required value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} placeholder="Diagnosis (Assessment)" className="w-full rounded-xl border px-3.5 py-2.5 text-sm" />
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Clinical notes & care plan" rows={2} className="w-full rounded-xl border px-3.5 py-2.5 text-sm" />
            <input type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} className="w-full rounded-xl border px-3.5 py-2.5 text-sm" />

            <div className="space-y-2 rounded-2xl bg-[#141920] p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-rose-300">Rx Prescription Medicines</p>
                <button
                  type="button"
                  onClick={() =>
                    setMedicines([
                      ...medicines,
                      { medicine_name: "", dosage: "", frequency: "", duration: "", instructions: "" },
                    ])
                  }
                  className="text-xs font-bold text-sky-300 hover:underline"
                >
                  + Add Medicine
                </button>
              </div>
              {medicines.map((m, i) => (
                <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <input placeholder="Medicine" value={m.medicine_name} onChange={(e) => setMedicines(medicines.map((x, idx) => (idx === i ? { ...x, medicine_name: e.target.value } : x)))} className="rounded-lg border px-3 py-2 text-xs" />
                  <input placeholder="Dosage" value={m.dosage} onChange={(e) => setMedicines(medicines.map((x, idx) => (idx === i ? { ...x, dosage: e.target.value } : x)))} className="rounded-lg border px-3 py-2 text-xs" />
                  <input placeholder="Frequency" value={m.frequency} onChange={(e) => setMedicines(medicines.map((x, idx) => (idx === i ? { ...x, frequency: e.target.value } : x)))} className="rounded-lg border px-3 py-2 text-xs" />
                  <input placeholder="Duration" value={m.duration} onChange={(e) => setMedicines(medicines.map((x, idx) => (idx === i ? { ...x, duration: e.target.value } : x)))} className="rounded-lg border px-3 py-2 text-xs" />
                </div>
              ))}
            </div>

            <button
              type="submit"
              className="btn-press glow-emerald w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 py-3.5 text-sm font-bold text-white hover:brightness-110"
            >
              Save Consultation & Generate Prescription
            </button>
          </form>
        </div>
      )}

      {/* Mobile Bottom App Navigation Bar (Easy Thumb Access) */}
      <nav
        aria-label="Doctor mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0A1322]/98 px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 lg:hidden"
      >
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: "dashboard" as Section, label: "Home", icon: LayoutDashboard },
            { id: "queue" as Section, label: "Queue", icon: Clock },
            { id: "waiting" as Section, label: "Waiting", icon: Users },
            { id: "patients" as Section, label: "Charts", icon: ClipboardList },
            { id: "prescriptions" as Section, label: "Rx", icon: Pill },
          ].map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[10px] font-bold transition ${
                  active
                    ? "bg-sky-500/20 text-sky-300"
                    : "text-slate-400 hover:text-white"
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
