"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  Calendar,
  CalendarPlus,
  Clock,
  Compass,
  FileText,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  RefreshCw,
  User,
  X,
} from "lucide-react";
import { useAppPreferences } from "@/components/AppPreferences";
import { CarePlusLogo } from "@/components/CarePlusLogo";
import { CampusWayfinderModule } from "@/components/CampusWayfinderModule";
import { DiagnosticRouterModule } from "@/components/DiagnosticRouterModule";
import { LabExplainerModule } from "@/components/LabExplainerModule";
import { LanguageSelector } from "@/components/LanguageSelector";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TimeSlotPicker } from "@/components/TimeSlotPicker";
import { Alert, Button, EmptyState, StatusBadge, type SemanticTone } from "@/components/ui";
import { portalApi, type AuthUser } from "@/lib/portal-api";

type Section =
  | "dashboard"
  | "book"
  | "appointments"
  | "queue"
  | "history"
  | "labs"
  | "map"
  | "checkup"
  | "profile"
  | "notifications";

const NAV: Array<{ id: Section; label: string; icon: typeof LayoutDashboard }> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "book", label: "Book Appointment", icon: CalendarPlus },
  { id: "appointments", label: "My Appointments", icon: Calendar },
  { id: "queue", label: "Live OPD Queue", icon: Clock },
  { id: "history", label: "Appointment History", icon: History },
  { id: "labs", label: "Lab Reports (AI)", icon: FileText },
  { id: "checkup", label: "Checkup Steps", icon: ListChecks },
  { id: "map", label: "Campus Map", icon: Compass },
  { id: "profile", label: "My Profile", icon: User },
  { id: "notifications", label: "Notifications", icon: Bell },
];

function statusTone(status?: string): SemanticTone {
  if (status === "Completed") return "ok";
  if (status === "Waiting") return "warn";
  if (status === "Cancelled" || status === "Skipped") return "err";
  return "info";
}

export default function PatientDashboardPage() {
  const { t } = useAppPreferences();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [section, setSection] = useState<Section>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [dash, setDash] = useState<any>(null);
  const [departments, setDepartments] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [slots, setSlots] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [liveQueue, setLiveQueue] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);

  const [bookDeptId, setBookDeptId] = useState<string>("");
  const [bookDoctorId, setBookDoctorId] = useState<string>("");
  const [bookDate, setBookDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [bookSlot, setBookSlot] = useState<string>("");
  const [bookReason, setBookReason] = useState<string>("");
  const [toast, setToast] = useState<{ ok: boolean; msg: string } | null>(null);

  const notify = (ok: boolean, msg: string) => {
    setToast({ ok, msg });
    setTimeout(() => setToast(null), 5000);
  };

  const refreshData = useCallback(async () => {
    try {
      const [d, a, lq, h, n, p] = await Promise.all([
        portalApi.patientDashboard(),
        portalApi.patientAppointments(),
        portalApi.patientLiveQueue(),
        portalApi.patientHistory(),
        portalApi.patientNotifications(),
        portalApi.patientProfile(),
      ]);
      setDash(d);
      setAppointments(a);
      setLiveQueue(lq);
      setHistory(h);
      setNotifications(n);
      setProfile(p);
    } catch {
      // handled by auth guard
    }
  }, []);

  useEffect(() => {
    portalApi
      .me()
      .then((res) => {
        if (res.user.role !== "patient") {
          router.replace(`/login?role=patient`);
          return;
        }
        setUser(res.user);
        setChecking(false);
        refreshData();
        portalApi.patientDepartments().then(setDepartments).catch(() => null);
      })
      .catch(() => {
        router.replace("/login?role=patient");
      });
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

  useEffect(() => {
    if (bookDeptId) {
      portalApi.patientDoctors(Number(bookDeptId)).then((list) => {
        setDoctors(list);
        setBookDoctorId(list[0] ? String(list[0].id) : "");
      });
    }
  }, [bookDeptId]);

  useEffect(() => {
    if (bookDoctorId && bookDate) {
      portalApi.patientSlots(Number(bookDoctorId), bookDate).then((res) => {
        setSlots(res.slots || []);
        const firstFree = (res.slots || []).find((s: any) => s.available);
        setBookSlot(firstFree ? firstFree.time : "");
      });
    }
  }, [bookDoctorId, bookDate]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookDoctorId || !bookSlot) return;
    try {
      const created = await portalApi.bookAppointment({
        doctor_id: Number(bookDoctorId),
        appointment_date: bookDate,
        appointment_time: bookSlot,
        reason: bookReason,
      });
      setBookReason("");
      notify(true, `Appointment booked! Your OPD Token is ${created.token_label}.`);
      await refreshData();
      setSection("queue");
    } catch (err) {
      notify(false, err instanceof Error ? err.message : "Booking failed");
    }
  };

  const handleCancel = async (id: number) => {
    try {
      await portalApi.cancelAppointment(id);
      notify(true, "Appointment cancelled.");
      await refreshData();
    } catch (err) {
      notify(false, err instanceof Error ? err.message : "Cancel failed");
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await portalApi.updatePatientProfile(profile);
      notify(true, "Profile updated.");
      await refreshData();
    } catch (err) {
      notify(false, err instanceof Error ? err.message : "Update failed");
    }
  };

  const handleLogout = async () => {
    await portalApi.logout();
    router.replace("/login?role=patient");
  };

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-ink-muted">
        <RefreshCw className="mr-2 h-4 w-4 animate-spin text-accent" />
        Verifying Patient session...
      </div>
    );
  }

  return (
    <div className="portal-canvas flex min-h-screen text-ink">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[2px] lg:hidden"
        />
      )}

      {/* Anchored Deep Petrol Sidebar */}
      <aside
        className={`sidebar-canvas fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-sidebar-border p-4 text-sidebar-fg transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-6 flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <CarePlusLogo size="md" variant="mint" />
            <div>
              <p className="text-sm font-bold text-white">CarePlus Connect</p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-sidebar-muted">
                {t.nav.patientPortal}
              </p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
            className="btn-ghost p-1.5 text-sidebar-muted hover:bg-sidebar-hover hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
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
                    : "text-sidebar-muted hover:bg-sidebar-hover hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.85} />
                <span className="truncate">{t.patient.nav[item.id]}</span>
                {item.id === "notifications" && (dash?.unread_notifications || 0) > 0 && (
                  <span className="ml-auto rounded-full bg-[#C94949] px-1.5 py-0.5 font-clinical-mono text-[10px] font-bold text-white">
                    {dash.unread_notifications}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <button
          onClick={handleLogout}
          className="btn-ghost mt-4 w-full justify-start border border-sidebar-border bg-white/5 px-3 py-2.5 text-sidebar-muted hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          {t.nav.signOut}
        </button>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line bg-surface px-3 py-2.5 shadow-[0_1px_2px_rgba(21,62,53,0.05)] sm:gap-3 sm:px-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="btn-secondary h-9 w-9 shrink-0 p-0 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink sm:text-base">
                {user?.name}
              </p>
              <p className="font-clinical-mono truncate text-xs text-ink-muted">
                ID: {dash?.patient?.patient_code || user?.patient_code}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <LanguageSelector compact />
            <ThemeToggle />
            <span
              role="status"
              aria-live="polite"
              title={t.patient.liveSync}
              className="hidden h-9 items-center gap-1.5 rounded-md border border-status-ok-line bg-status-ok px-2.5 text-xs font-medium text-status-ok-fg md:inline-flex"
            >
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
              {t.patient.liveSync}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 space-y-5 overflow-x-hidden p-3.5 pb-24 sm:space-y-6 sm:p-6 lg:pb-8">
          {toast && (
            <Alert tone={toast.ok ? "ok" : "err"} className="animate-fade-in">
              {toast.msg}
            </Alert>
          )}

          {/* DASHBOARD */}
          {section === "dashboard" && (
            <div className="animate-fade-up space-y-6">
              <div className="clinical-card overflow-hidden">
                <div className="grid sm:grid-cols-12">
                  <div className="flex flex-col justify-center p-6 sm:col-span-7 sm:p-8">
                    <span className="pill-info inline-flex w-fit rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                      {t.patient.companion}
                    </span>
                    <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink">
                      {t.patient.greeting} {user?.name?.split(" ")[0]}
                    </h1>
                    <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-muted">
                      {t.patient.welcomeDesc}
                    </p>
                  </div>
                  <div className="hidden border-l border-line bg-subtle sm:col-span-5 sm:block">
                    <img
                      src="/images/portal-patient.jpg"
                      alt="CarePlus Connect outpatient lounge"
                      className="h-full min-h-[180px] w-full object-cover"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-6">
                <div className="clinical-card kpi-stripe-petrol col-span-2 flex flex-col justify-between p-5 sm:col-span-1 sm:p-6">
                  <div>
                    <p className="text-xs font-semibold text-ink-muted">
                      {dash?.upcoming_appointment ? t.patient.myToken : t.patient.nav.book}
                    </p>
                    <p className="font-clinical-mono mt-2 text-2xl font-semibold text-accent">
                      {dash?.upcoming_appointment?.token_label || "—"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection(dash?.upcoming_appointment ? "queue" : "book")}
                    className="btn-ghost mt-2 w-fit px-0 py-0 text-xs font-semibold text-accent hover:bg-transparent hover:underline"
                  >
                    {dash?.upcoming_appointment ? t.patient.nav.queue : t.home.bookAppointment}
                  </button>
                </div>
                <div className="clinical-card kpi-stripe-sage p-5 sm:p-6">
                  <p className="text-xs font-semibold text-ink-muted">{t.patient.appointments}</p>
                  <p className="font-clinical-mono mt-2 text-2xl font-semibold text-ink">
                    {dash?.total_appointments ?? 0}
                  </p>
                </div>
                <div className="clinical-card kpi-stripe-amber p-5 sm:p-6">
                  <p className="text-xs font-semibold text-ink-muted">{t.patient.unreadAlerts}</p>
                  <p className="font-clinical-mono mt-2 text-2xl font-semibold text-status-warn-fg">
                    {dash?.unread_notifications ?? 0}
                  </p>
                </div>
              </div>

              {dash?.upcoming_appointment ? (
                <div className="clinical-card border-l-4 border-l-accent p-6">
                  <div className="flex flex-wrap items-start justify-between gap-6">
                    <div className="space-y-1.5">
                      <span className="pill-info font-clinical-mono inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold">
                        {t.patient.upcoming} · {dash.upcoming_appointment.token_label}
                      </span>
                      <h3 className="text-xl font-bold text-ink">
                        {dash.upcoming_appointment.doctor_name}
                      </h3>
                      <p className="text-sm text-ink-muted">
                        {dash.upcoming_appointment.department} ·{" "}
                        {dash.upcoming_appointment.room_number}
                      </p>
                      <p className="font-clinical-mono text-xs text-ink-muted">
                        {dash.upcoming_appointment.appointment_date} at{" "}
                        {dash.upcoming_appointment.appointment_time}
                      </p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-xs font-medium text-ink-muted">{t.patient.estWait}</p>
                      <p className="font-clinical-mono mt-0.5 text-4xl font-semibold text-accent">
                        {dash.upcoming_appointment.estimated_wait_mins}m
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        <span className="font-clinical-mono font-medium text-ink">
                          {dash.upcoming_appointment.patients_ahead}
                        </span>{" "}
                        {t.patient.ahead} ·{" "}
                        <strong className="text-ink">
                          {dash.upcoming_appointment.status}
                        </strong>
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="clinical-card p-8 text-center">
                  <p className="text-base font-semibold text-ink">
                    {t.patient.noUpcoming}
                  </p>
                  <p className="mt-1 text-sm text-ink-muted">
                    {t.patient.noUpcomingSub}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSection("book")}
                    className="btn-primary mt-5 px-5"
                  >
                    {t.home.bookAppointment}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* BOOK APPOINTMENT */}
          {section === "book" && (
            <form
              onSubmit={handleBook}
              className="clinical-card animate-fade-up mx-auto max-w-2xl space-y-5 p-6 sm:p-8"
            >
              <div>
                <h1 className="text-xl font-bold text-ink">{t.patient.bookOpdTitle}</h1>
                <p className="mt-1 text-sm text-ink-muted">
                  {t.book.subtitle}
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink">
                    {t.patient.departmentLabel}
                  </label>
                  <select
                    required
                    value={bookDeptId}
                    onChange={(e) => setBookDeptId(e.target.value)}
                    className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
                  >
                    <option value="">{t.patient.selectDept}</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.department_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink">
                    {t.patient.doctorLabel}
                  </label>
                  <select
                    required
                    value={bookDoctorId}
                    onChange={(e) => setBookDoctorId(e.target.value)}
                    className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
                  >
                    <option value="">{t.patient.selectDoctor}</option>
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.room_number})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  {t.patient.dateLabel}
                </label>
                <input
                  type="date"
                  required
                  value={bookDate}
                  onChange={(e) => setBookDate(e.target.value)}
                  className="font-clinical-mono w-full rounded-lg border px-3.5 py-2.5 text-sm sm:w-64"
                />
              </div>
              <TimeSlotPicker
                slots={slots}
                selectedSlot={bookSlot}
                onSelect={setBookSlot}
                onRefresh={() => {
                  if (bookDoctorId && bookDate) {
                    portalApi.patientSlots(Number(bookDoctorId), bookDate).then((res) => {
                      setSlots(res.slots || []);
                    });
                  }
                }}
                label={t.book.step4}
              />
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  {t.patient.reasonLabel}
                </label>
                <input
                  value={bookReason}
                  onChange={(e) => setBookReason(e.target.value)}
                  placeholder={t.patient.reasonHint}
                  className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={!bookDoctorId || !bookSlot}
                className="btn-primary w-full py-3"
              >
                {t.patient.bookConfirmBtn}
              </button>
            </form>
          )}

          {/* MY APPOINTMENTS */}
          {section === "appointments" && (
            <div className="clinical-card animate-fade-up p-6">
              <h1 className="mb-4 text-lg font-bold text-ink">{t.patient.myAppointmentsTitle}</h1>
              <div className="divide-y divide-line">
                {appointments.map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        <span className="font-clinical-mono mr-2 text-accent">
                          {a.token_label}
                        </span>
                        {a.doctor_name}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {a.department} ·{" "}
                        <span className="font-clinical-mono">
                          {a.appointment_date} {a.appointment_time}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge tone={statusTone(a.status)} label={a.status} />
                      {a.status === "Waiting" && (
                        <button
                          type="button"
                          onClick={() => handleCancel(a.id)}
                          className="btn-danger px-2.5 py-1"
                        >
                          {t.patient.cancel}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {appointments.length === 0 && (
                  <EmptyState
                    icon={<Calendar className="h-5 w-5" aria-hidden="true" />}
                    title={t.patient.noAppointments}
                    description="Book an OPD visit to receive a live token and estimated call time."
                    className="mt-2"
                    action={
                      <Button size="sm" onClick={() => setSection("book")}>
                        {t.patient.nav.book}
                      </Button>
                    }
                  />
                )}
              </div>
            </div>
          )}

          {/* LIVE OPD QUEUE */}
          {section === "queue" && (
            <div className="animate-fade-up space-y-6">
              <h1 className="sr-only">{t.patient.nav.queue}</h1>
              {liveQueue.map((q) => (
                <div key={q.id} className="clinical-card p-6">
                  <div className="flex flex-wrap items-center justify-between gap-6">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                        {t.patient.myToken}
                      </p>
                      <p className="font-clinical-mono mt-1 text-3xl font-semibold text-ink">
                        {q.token_label}
                      </p>
                      <p className="mt-1 text-sm text-ink-muted">
                        {q.doctor_name} · {q.room_number}
                      </p>
                    </div>
                    <div className="grid w-full grid-cols-3 gap-2 text-center sm:w-auto sm:gap-3">
                      <div className="rounded-lg border border-line bg-subtle px-2.5 py-3 sm:px-4">
                        <p className="text-xs text-ink-muted">{t.patient.serving}</p>
                        <p className="font-clinical-mono mt-0.5 truncate text-sm font-semibold text-status-ok-fg sm:text-base">
                          {q.currently_serving}
                        </p>
                      </div>
                      <div className="rounded-lg border border-line bg-subtle px-2.5 py-3 sm:px-4">
                        <p className="text-xs text-ink-muted">{t.patient.aheadLabel}</p>
                        <p className="font-clinical-mono mt-0.5 text-sm font-semibold text-ink sm:text-base">
                          {q.patients_ahead}
                        </p>
                      </div>
                      <div className="rounded-lg border border-line bg-subtle px-2.5 py-3 sm:px-4">
                        <p className="text-xs text-ink-muted">{t.patient.waitLabel} (est.)</p>
                        <p className="font-clinical-mono mt-0.5 text-sm font-semibold text-status-warn-fg sm:text-base">
                          {q.estimated_wait_mins}m
                        </p>
                      </div>
                    </div>
                  </div>
                  <p className="mt-4 border-t border-line pt-3 text-xs text-ink-muted">
                    {t.patient.statusLabel}: <strong className="text-ink">{q.status}</strong> · {t.patient.privacyNote}
                  </p>
                </div>
              ))}
              {liveQueue.length === 0 && (
                <EmptyState
                  icon={<Clock className="h-5 w-5" aria-hidden="true" />}
                  title={t.patient.noQueue}
                  description="When you have an active appointment today, your token position and estimated wait appear here."
                  className="clinical-card py-12"
                  action={
                    <Button size="sm" onClick={() => setSection("book")}>
                      {t.patient.nav.book}
                    </Button>
                  }
                />
              )}
            </div>
          )}

          {/* APPOINTMENT HISTORY */}
          {section === "history" && (
            <div className="animate-fade-up space-y-4">
              <h1 className="sr-only">{t.patient.nav.history}</h1>
              {history.map((c) => (
                <div key={c.id} className="clinical-card p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-base font-semibold text-ink">
                      {c.diagnosis}
                    </h4>
                    <span className="font-clinical-mono text-xs text-ink-muted">
                      {c.created_at.slice(0, 10)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs font-medium text-accent">
                    {c.doctor_name} · {c.department}
                  </p>
                  <p className="mt-3 text-sm text-ink-muted">
                    <strong className="text-ink">Symptoms:</strong> {c.symptoms}
                  </p>
                  {c.consultation_notes && (
                    <p className="mt-1 text-sm text-ink-muted">
                      <strong className="text-ink">Notes:</strong>{" "}
                      {c.consultation_notes}
                    </p>
                  )}
                  {c.prescriptions?.length > 0 && (
                    <div className="mt-4 rounded-lg border border-line bg-subtle p-4">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-accent">
                        Prescription
                      </p>
                      <div className="space-y-1.5">
                        {c.prescriptions.map((p: any, idx: number) => (
                          <p key={idx} className="text-xs text-ink">
                            • <strong>{p.medicine_name}</strong>{" "}
                            <span className="font-clinical-mono">{p.dosage}</span>{" "}
                            <span className="text-ink-muted">
                              — {p.frequency} for {p.duration}
                            </span>
                          </p>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
              {history.length === 0 && (
                <div className="clinical-card p-10 text-center text-sm text-ink-muted">
                  {t.patient.noHistory}
                </div>
              )}
            </div>
          )}

          {section === "labs" && (
            <>
              <h1 className="sr-only">{t.patient.nav.labs}</h1>
              <LabExplainerModule refreshSignal={0} />
            </>
          )}
          {section === "checkup" && (
            <>
              <h1 className="sr-only">{t.patient.nav.checkup}</h1>
              <DiagnosticRouterModule refreshSignal={0} />
            </>
          )}
          {section === "map" && (
            <>
              <h1 className="sr-only">{t.patient.nav.map}</h1>
              <CampusWayfinderModule />
            </>
          )}

          {/* MY PROFILE */}
          {section === "profile" && profile && (
            <form
              onSubmit={handleProfileSave}
              className="clinical-card animate-fade-up mx-auto max-w-xl space-y-4 p-6"
            >
              <h1 className="text-lg font-bold text-ink">
                {t.patient.myProfileTitle}{" "}
                <span className="font-clinical-mono text-sm font-medium text-accent">
                  ({profile.patient_code})
                </span>
              </h1>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">{t.patient.fullName}</label>
                <input
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">{t.patient.phone}</label>
                <input
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  className="font-clinical-mono w-full rounded-lg border px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">{t.patient.address}</label>
                <input
                  value={profile.address}
                  onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                  className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  {t.patient.allergies}
                </label>
                <input
                  value={profile.allergies}
                  onChange={(e) => setProfile({ ...profile, allergies: e.target.value })}
                  className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                className="btn-primary w-full"
              >
                {t.patient.saveProfile}
              </button>
            </form>
          )}

          {/* NOTIFICATIONS */}
          {section === "notifications" && (
            <div className="clinical-card animate-fade-up space-y-2 p-6">
              <h1 className="mb-3 text-lg font-bold text-ink">{t.patient.notificationsTitle}</h1>
              {notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!n.is_read) {
                      portalApi.markNotifRead(n.id).then(refreshData);
                    }
                  }}
                  className={`cursor-pointer rounded-lg border p-4 transition-colors duration-150 ${
                    n.is_read
                      ? "border-line bg-subtle"
                      : "border-status-info-line bg-status-info"
                  }`}
                >
                  <p className="text-sm font-semibold text-ink">{n.title}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">{n.message}</p>
                </div>
              ))}
              {notifications.length === 0 && (
                <p className="py-10 text-center text-sm text-ink-muted">
                  {t.patient.noNotifs}
                </p>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom App Navigation Bar */}
      <nav
        aria-label="Patient mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 shadow-[0_-4px_16px_-8px_rgba(15,42,54,0.12)] lg:hidden"
      >
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: "dashboard" as Section, label: t.patient.mobile.home, icon: LayoutDashboard },
            { id: "book" as Section, label: t.patient.mobile.book, icon: CalendarPlus },
            { id: "queue" as Section, label: t.patient.mobile.queue, icon: Clock },
            { id: "labs" as Section, label: t.patient.mobile.labs, icon: FileText },
            { id: "map" as Section, label: t.patient.mobile.map, icon: Compass },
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
                  active ? "bg-accent-soft text-accent-soft-fg hover:bg-accent-soft hover:text-accent-soft-fg" : ""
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
