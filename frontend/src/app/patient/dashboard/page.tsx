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
import { CampusWayfinderModule } from "@/components/CampusWayfinderModule";
import { DiagnosticRouterModule } from "@/components/DiagnosticRouterModule";
import { LabExplainerModule } from "@/components/LabExplainerModule";
import { ThemeToggle } from "@/components/ThemeToggle";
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

export default function PatientDashboardPage() {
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

  // Booking form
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
      const [d, a, lq, h, n, p, depts] = await Promise.all([
        portalApi.patientDashboard(),
        portalApi.patientAppointments(),
        portalApi.patientLiveQueue(),
        portalApi.patientHistory(),
        portalApi.patientNotifications(),
        portalApi.patientProfile(),
        portalApi.patientDepartments(),
      ]);
      setDash(d);
      setAppointments(a);
      setLiveQueue(lq);
      setHistory(h);
      setNotifications(n);
      setProfile(p);
      setDepartments(depts);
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
      })
      .catch(() => {
        router.replace("/login?role=patient");
      });
  }, [router, refreshData]);

  // Live 10-second auto-refresh for OPD queue synchronization
  useEffect(() => {
    if (!user) return;
    const t = setInterval(refreshData, 10000);
    return () => clearInterval(t);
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
      notify(true, "Profile updated cleanly.");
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
      <div className="flex min-h-screen items-center justify-center text-slate-300">
        <RefreshCw className="mr-2 h-5 w-5 animate-spin text-cyan-400" />
        Verifying Patient session...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen overflow-x-hidden">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}
      {/* Patient Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-white/10 bg-[#0B1220] p-4 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-6 flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-teal-500 text-white">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-white">CarePlus Connect</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                Patient Portal
              </p>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400">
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
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "bg-gradient-to-r from-cyan-500 to-teal-500 text-white shadow-sm"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.id === "notifications" && (dash?.unread_notifications || 0) > 0 && (
                  <span className="ml-auto rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {dash.unread_notifications}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <button
          onClick={handleLogout}
          className="mt-4 flex items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm font-semibold text-rose-200 hover:bg-rose-500/20"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-[#0D1117]/85 px-4 py-3.5 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-slate-300">
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h2 className="text-base font-extrabold text-white sm:text-lg">
                Welcome, {user?.name}
              </h2>
              <p className="text-xs text-cyan-300">
                Patient ID: {dash?.patient?.patient_code || user?.patient_code}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
              ● Live Sync (10s)
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 p-4 sm:p-6">
          {toast && (
            <div
              className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
                toast.ok
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                  : "border-rose-500/40 bg-rose-500/15 text-rose-200"
              }`}
            >
              {toast.msg}
            </div>
          )}

          {/* DASHBOARD */}
          {section === "dashboard" && (
            <div className="animate-fade-up space-y-5">
              {/* Warm Visual Welcome Banner */}
              <div className="card-3d relative overflow-hidden rounded-3xl">
                <img
                  src="/images/portal-patient.jpg"
                  alt="Comfortable Zydus outpatient lounge"
                  className="h-44 w-full object-cover sm:h-52"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/60 to-transparent" />
                <div className="absolute inset-y-0 left-0 flex flex-col justify-center p-6 sm:p-8">
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-cyan-500/25 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-cyan-200 backdrop-blur-sm">
                    CarePlus Connect · Patient Companion
                  </span>
                  <h3 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
                    Good to see you, {user?.name?.split(" ")[0]}!
                  </h3>
                  <p className="mt-1 max-w-md text-xs text-slate-200 sm:text-sm">
                    Track your live OPD queue, book visits, explore campus routes, or read AI-explained lab reports in your language.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="card-3d relative overflow-hidden rounded-2xl p-5">
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-400 to-teal-500" />
                  <p className="text-xs font-semibold text-slate-400">Patient ID</p>
                  <p className="tabular-nums mt-1 text-2xl font-extrabold text-cyan-300">
                    {dash?.patient?.patient_code}
                  </p>
                </div>
                <div className="card-3d relative overflow-hidden rounded-2xl p-5">
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-400 to-indigo-500" />
                  <p className="text-xs font-semibold text-slate-400">Total Appointments</p>
                  <p className="tabular-nums mt-1 text-2xl font-extrabold text-sky-300">
                    {dash?.total_appointments ?? 0}
                  </p>
                </div>
                <div className="card-3d relative overflow-hidden rounded-2xl p-5">
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-rose-400 to-amber-400" />
                  <p className="text-xs font-semibold text-slate-400">Unread Alerts</p>
                  <p className="tabular-nums mt-1 text-2xl font-extrabold text-rose-300">
                    {dash?.unread_notifications ?? 0}
                  </p>
                </div>
              </div>

              {dash?.upcoming_appointment ? (
                <div className="card-3d relative overflow-hidden rounded-3xl p-6 sm:p-7">
                  <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-cyan-400 via-emerald-400 to-rose-400" />
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <span className="rounded-lg bg-cyan-500/20 px-3 py-1 text-xs font-bold text-cyan-300">
                        UPCOMING · {dash.upcoming_appointment.token_label}
                      </span>
                      <h3 className="mt-2 text-2xl font-extrabold text-white">
                        {dash.upcoming_appointment.doctor_name}
                      </h3>
                      <p className="text-sm text-slate-400">
                        {dash.upcoming_appointment.department} · {dash.upcoming_appointment.room_number}
                      </p>
                      <p className="mt-1 text-xs text-slate-300">
                        {dash.upcoming_appointment.appointment_date} at {dash.upcoming_appointment.appointment_time}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-400">Est. Wait</p>
                      <p className="text-4xl font-extrabold text-emerald-300">
                        {dash.upcoming_appointment.estimated_wait_mins}m
                      </p>
                      <p className="text-xs text-slate-400">
                        {dash.upcoming_appointment.patients_ahead} ahead · Status:{" "}
                        <strong className="text-white">{dash.upcoming_appointment.status}</strong>
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="glass-panel rounded-3xl p-8 text-center">
                  <p className="text-base font-bold text-white">No upcoming appointment</p>
                  <button
                    onClick={() => setSection("book")}
                    className="mt-4 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-5 py-2.5 text-sm font-bold text-white"
                  >
                    Book Appointment
                  </button>
                </div>
              )}
            </div>
          )}

          {/* BOOK APPOINTMENT */}
          {section === "book" && (
            <form onSubmit={handleBook} className="glass-panel animate-fade-up mx-auto max-w-2xl space-y-4 rounded-3xl p-6 sm:p-8">
              <h3 className="text-xl font-extrabold text-white">Book OPD Appointment</h3>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">Department</label>
                <select
                  required
                  value={bookDeptId}
                  onChange={(e) => setBookDeptId(e.target.value)}
                  className="w-full rounded-xl border px-3.5 py-3 text-sm"
                >
                  <option value="">Select department...</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.department_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">Doctor</label>
                <select
                  required
                  value={bookDoctorId}
                  onChange={(e) => setBookDoctorId(e.target.value)}
                  className="w-full rounded-xl border px-3.5 py-3 text-sm"
                >
                  <option value="">Select doctor...</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.room_number})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">Appointment Date</label>
                <input
                  type="date"
                  required
                  value={bookDate}
                  onChange={(e) => setBookDate(e.target.value)}
                  className="w-full rounded-xl border px-3.5 py-3 text-sm"
                />
              </div>
              {slots.length > 0 && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">Available Time Slots</label>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {slots.map((s) => (
                      <button
                        type="button"
                        key={s.time}
                        disabled={!s.available}
                        onClick={() => setBookSlot(s.time)}
                        className={`rounded-lg py-2 text-xs font-bold transition ${
                          bookSlot === s.time
                            ? "bg-cyan-500 text-white"
                            : s.available
                            ? "bg-[#141920] text-slate-200 hover:bg-cyan-500/20"
                            : "bg-slate-800/50 text-slate-600 line-through"
                        }`}
                      >
                        {s.time}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">Reason for Visit</label>
                <input
                  value={bookReason}
                  onChange={(e) => setBookReason(e.target.value)}
                  placeholder="Brief symptoms or follow-up note"
                  className="w-full rounded-xl border px-3.5 py-3 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={!bookDoctorId || !bookSlot}
                className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 py-3.5 text-sm font-bold text-white disabled:opacity-50"
              >
                Confirm Appointment & Generate OPD Token
              </button>
            </form>
          )}

          {/* MY APPOINTMENTS */}
          {section === "appointments" && (
            <div className="glass-panel animate-fade-up rounded-3xl p-5">
              <h3 className="mb-4 text-lg font-extrabold text-white">My Appointments</h3>
              <div className="space-y-2.5">
                {appointments.map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#141920] px-4 py-3.5"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">
                        {a.token_label} · {a.doctor_name}
                      </p>
                      <p className="text-xs text-slate-400">
                        {a.department} · {a.appointment_date} at {a.appointment_time}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-cyan-500/20 px-3 py-1 text-xs font-bold text-cyan-300">
                        {a.status}
                      </span>
                      {a.status === "Waiting" && (
                        <button
                          onClick={() => handleCancel(a.id)}
                          className="rounded-lg bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-300 hover:bg-rose-500/25"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {appointments.length === 0 && (
                  <p className="py-8 text-center text-sm text-slate-400">No appointments yet.</p>
                )}
              </div>
            </div>
          )}

          {/* LIVE OPD QUEUE */}
          {section === "queue" && (
            <div className="animate-fade-up space-y-4">
              {liveQueue.map((q) => (
                <div key={q.id} className="glass-panel rounded-3xl p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase text-cyan-300">My Token</p>
                      <p className="text-3xl font-extrabold text-white">{q.token_label}</p>
                      <p className="text-sm text-slate-400">{q.doctor_name} · {q.room_number}</p>
                    </div>
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="rounded-xl bg-[#141920] px-4 py-3">
                        <p className="text-[11px] text-slate-400">Serving</p>
                        <p className="text-lg font-extrabold text-emerald-300">{q.currently_serving}</p>
                      </div>
                      <div className="rounded-xl bg-[#141920] px-4 py-3">
                        <p className="text-[11px] text-slate-400">Ahead</p>
                        <p className="text-lg font-extrabold text-white">{q.patients_ahead}</p>
                      </div>
                      <div className="rounded-xl bg-[#141920] px-4 py-3">
                        <p className="text-[11px] text-slate-400">Wait</p>
                        <p className="text-lg font-extrabold text-amber-300">{q.estimated_wait_mins}m</p>
                      </div>
                    </div>
                  </div>
                  <p className="mt-4 text-xs text-slate-400">
                    Status: <strong className="text-white">{q.status}</strong> · Only your own queue position is shown for privacy.
                  </p>
                </div>
              ))}
              {liveQueue.length === 0 && (
                <div className="glass-panel rounded-3xl p-10 text-center text-sm text-slate-400">
                  No active queue tokens right now. Book an appointment to join a queue!
                </div>
              )}
            </div>
          )}

          {/* APPOINTMENT HISTORY & PRESCRIPTIONS */}
          {section === "history" && (
            <div className="animate-fade-up space-y-4">
              {history.map((c) => (
                <div key={c.id} className="glass-panel rounded-2xl p-5">
                  <div className="flex flex-wrap justify-between gap-2">
                    <h4 className="font-bold text-white">{c.diagnosis}</h4>
                    <span className="text-xs text-slate-400">{c.created_at.slice(0, 10)}</span>
                  </div>
                  <p className="text-xs text-cyan-300">{c.doctor_name} · {c.department}</p>
                  <p className="mt-2 text-sm text-slate-300"><strong>Symptoms:</strong> {c.symptoms}</p>
                  {c.consultation_notes && (
                    <p className="mt-1 text-sm text-slate-300"><strong>Notes:</strong> {c.consultation_notes}</p>
                  )}
                  {c.prescriptions?.length > 0 && (
                    <div className="mt-3 rounded-xl bg-[#141920] p-3">
                      <p className="mb-2 text-xs font-bold text-emerald-300">Prescription</p>
                      {c.prescriptions.map((p: any, idx: number) => (
                        <p key={idx} className="text-xs text-slate-200">
                          • <strong>{p.medicine_name}</strong> {p.dosage} — {p.frequency} for {p.duration}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {history.length === 0 && (
                <div className="glass-panel rounded-3xl p-10 text-center text-sm text-slate-400">
                  No completed consultations yet.
                </div>
              )}
            </div>
          )}

          {/* EXISTING MODULES PRESERVED */}
          {section === "labs" && <LabExplainerModule refreshSignal={0} />}
          {section === "checkup" && <DiagnosticRouterModule refreshSignal={0} />}
          {section === "map" && <CampusWayfinderModule />}

          {/* MY PROFILE */}
          {section === "profile" && profile && (
            <form onSubmit={handleProfileSave} className="glass-panel animate-fade-up mx-auto max-w-xl space-y-4 rounded-3xl p-6">
              <h3 className="text-lg font-extrabold text-white">My Profile ({profile.patient_code})</h3>
              <input
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                placeholder="Name"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
              />
              <input
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                placeholder="Phone"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
              />
              <input
                value={profile.address}
                onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                placeholder="Address"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
              />
              <input
                value={profile.allergies}
                onChange={(e) => setProfile({ ...profile, allergies: e.target.value })}
                placeholder="Known Allergies"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
              />
              <button type="submit" className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 py-3 text-sm font-bold text-white">
                Save Profile
              </button>
            </form>
          )}

          {/* NOTIFICATIONS */}
          {section === "notifications" && (
            <div className="glass-panel animate-fade-up space-y-2.5 rounded-3xl p-5">
              <h3 className="mb-2 text-lg font-extrabold text-white">Notifications</h3>
              {notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!n.is_read) {
                      portalApi.markNotifRead(n.id).then(refreshData);
                    }
                  }}
                  className={`cursor-pointer rounded-2xl border p-4 ${
                    n.is_read
                      ? "border-white/5 bg-[#141920]"
                      : "border-cyan-500/40 bg-cyan-500/10"
                  }`}
                >
                  <p className="text-sm font-bold text-white">{n.title}</p>
                  <p className="mt-0.5 text-xs text-slate-300">{n.message}</p>
                </div>
              ))}
              {notifications.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-400">No notifications yet.</p>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
