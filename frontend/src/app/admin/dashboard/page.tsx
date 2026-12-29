"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Building2,
  Calendar,
  ClipboardList,
  FileUp,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { AnalyticsDashboard } from "@/components/AnalyticsDashboard";
import { useAppPreferences } from "@/components/AppPreferences";
import { CarePlusLogo } from "@/components/CarePlusLogo";
import { DataManagerForms } from "@/components/DataManagerForms";
import { LanguageSelector } from "@/components/LanguageSelector";
import { RoleSwitcher } from "@/components/RoleSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { portalApi, type AuthUser } from "@/lib/portal-api";

type Section =
  | "dashboard"
  | "patients"
  | "doctors"
  | "departments"
  | "appointments"
  | "users"
  | "analytics"
  | "tools"
  | "audit";

const NAV: Array<{ id: Section; label: string; icon: typeof LayoutDashboard }> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "patients", label: "Patient Management", icon: Users },
  { id: "doctors", label: "Doctor Management", icon: Stethoscope },
  { id: "departments", label: "Departments", icon: Building2 },
  { id: "appointments", label: "Appointments", icon: Calendar },
  { id: "users", label: "User Management", icon: UserCog },
  { id: "analytics", label: "Reports & Analytics", icon: BarChart3 },
  { id: "tools", label: "Lab PDF & Data Tools", icon: FileUp },
  { id: "audit", label: "Audit Logs", icon: ClipboardList },
];

export default function AdminDashboardPage() {
  const { t } = useAppPreferences();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [section, setSection] = useState<Section>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const [overview, setOverview] = useState<any>(null);
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [toast, setToast] = useState<{ ok: boolean; msg: string } | null>(null);

  const [newDeptName, setNewDeptName] = useState("");
  const [newDeptDesc, setNewDeptDesc] = useState("");
  const [newDocName, setNewDocName] = useState("");
  const [newDocEmail, setNewDocEmail] = useState("");
  const [newDocDeptId, setNewDocDeptId] = useState("");
  const [newDocRoom, setNewDocRoom] = useState("Block A - 210");
  const [newPatName, setNewPatName] = useState("");
  const [newPatEmail, setNewPatEmail] = useState("");
  const [newPatPhone, setNewPatPhone] = useState("");

  const notify = (ok: boolean, msg: string) => {
    setToast({ ok, msg });
    setTimeout(() => setToast(null), 5000);
  };

  const refreshData = useCallback(async () => {
    try {
      const [ov, pats, docs, depts, appts, us, logs] = await Promise.all([
        portalApi.adminOverview(),
        portalApi.adminPatients(),
        portalApi.adminDoctors(),
        portalApi.adminDepartments(),
        portalApi.adminAppointments(),
        portalApi.adminUsers(),
        portalApi.adminAuditLogs(),
      ]);
      setOverview(ov);
      setPatients(pats);
      setDoctors(docs);
      setDepartments(depts);
      setAppointments(appts);
      setUsers(us);
      setAuditLogs(logs);
      if (depts.length > 0 && !newDocDeptId) setNewDocDeptId(String(depts[0].id));
    } catch {
      // handled
    }
  }, [newDocDeptId]);

  useEffect(() => {
    portalApi
      .me()
      .then((res) => {
        if (res.user.role !== "admin") {
          router.replace("/login?role=admin");
          return;
        }
        setUser(res.user);
        setChecking(false);
        refreshData();
      })
      .catch(() => router.replace("/login?role=admin"));
  }, [router, refreshData]);

  const handleAddDept = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await portalApi.adminCreateDepartment({
        department_name: newDeptName,
        description: newDeptDesc,
      });
      setNewDeptName("");
      setNewDeptDesc("");
      notify(true, "Department added.");
      await refreshData();
    } catch (err) {
      notify(false, err instanceof Error ? err.message : "Failed");
    }
  };

  const handleAddDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await portalApi.adminCreateDoctor({
        name: newDocName,
        email: newDocEmail,
        department_id: Number(newDocDeptId),
        room_number: newDocRoom,
      });
      setNewDocName("");
      setNewDocEmail("");
      notify(true, "Doctor account created (default pass: Doctor@Zydus2026).");
      await refreshData();
    } catch (err) {
      notify(false, err instanceof Error ? err.message : "Failed");
    }
  };

  const handleAddPat = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await portalApi.adminCreatePatient({
        name: newPatName,
        email: newPatEmail,
        phone: newPatPhone,
      });
      setNewPatName("");
      setNewPatEmail("");
      setNewPatPhone("");
      notify(true, "Patient registered (default pass: Patient@Zydus2026).");
      await refreshData();
    } catch (err) {
      notify(false, err instanceof Error ? err.message : "Failed");
    }
  };

  const toggleUserStatus = async (u: any) => {
    try {
      const next = u.status === "active" ? "inactive" : "active";
      await portalApi.adminUpdateUser(u.id, { status: next });
      notify(true, `Updated ${u.email} to ${next}.`);
      await refreshData();
    } catch (err) {
      notify(false, err instanceof Error ? err.message : "Update failed");
    }
  };

  const handleLogout = async () => {
    await portalApi.logout();
    router.replace("/login?role=admin");
  };

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-ink-muted">
        <RefreshCw className="mr-2 h-4 w-4 animate-spin text-accent" />
        Verifying Admin session...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[2px] lg:hidden"
        />
      )}

      {/* Anchored Deep Petrol Admin Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-sidebar-border bg-sidebar-bg p-4 text-sidebar-fg transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-6 flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <CarePlusLogo size="md" variant="mint" />
            <div>
              <p className="text-sm font-bold text-white">CarePlus Connect</p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-sidebar-muted">
                {t.nav.adminPortal}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
            className="btn-ghost h-9 w-9 p-0 text-sidebar-muted hover:bg-sidebar-hover hover:text-white lg:hidden"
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
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  setSection(item.id);
                  setSidebarOpen(false);
                }}
                className={`btn-ghost w-full justify-start gap-3 px-3 py-2.5 ${
                  active
                    ? "bg-sidebar-active font-semibold text-sidebar-active-fg shadow-sm hover:bg-sidebar-active hover:text-sidebar-active-fg"
                    : "text-sidebar-muted hover:bg-sidebar-hover hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.85} />
                <span className="truncate">{t.admin.nav[item.id]}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={handleLogout}
          className="btn-ghost mt-4 w-full justify-start gap-3 border border-sidebar-border px-3 py-2.5 text-sidebar-muted hover:bg-sidebar-hover hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          {t.nav.signOut}
        </button>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 shadow-[0_1px_2px_rgba(15,42,54,0.05)] sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="btn-ghost h-9 w-9 p-0 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink sm:text-base">
                {t.nav.adminPortal}
              </p>
              <p className="truncate text-xs text-ink-muted">
                {user?.name} · {overview?.db_engine || "Checking DB..."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden xl:flex">
              <RoleSwitcher
                active="admin"
                patientHref="/patient/dashboard"
                adminHref="/admin/dashboard"
              />
            </div>
            <div className="flex">
              <LanguageSelector compact />
            </div>
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 p-4 pb-24 sm:space-y-6 sm:p-6 lg:pb-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
              {t.admin.nav[section]}
            </h1>
          </div>
          {toast && (
            <div
              className={`animate-fade-in rounded-lg px-4 py-3 text-sm font-medium ${
                toast.ok ? "pill-ok" : "pill-err"
              }`}
            >
              {toast.msg}
            </div>
          )}

          {section === "dashboard" && overview && (
            <div className="animate-fade-up space-y-6">
              <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
                {[
                  { label: t.admin.totalUsers, val: overview.counts.users, stripe: "kpi-stripe-petrol" },
                  { label: t.admin.patients, val: overview.counts.patients, stripe: "kpi-stripe-sage" },
                  { label: t.admin.doctors, val: overview.counts.doctors, stripe: "kpi-stripe-slate" },
                  { label: t.admin.departments, val: overview.counts.departments, stripe: "kpi-stripe-petrol" },
                  { label: t.admin.todaysAppts, val: overview.counts.appointments_today, stripe: "kpi-stripe-amber" },
                  { label: t.admin.waitingNow, val: overview.counts.waiting_today, stripe: "kpi-stripe-clay" },
                  { label: t.admin.consultations, val: overview.counts.consultations, stripe: "kpi-stripe-sage" },
                ].map((k) => (
                  <div key={k.label} className={`clinical-card ${k.stripe} p-6`}>
                    <p className="text-xs font-semibold text-ink-muted">{k.label}</p>
                    <p className="font-clinical-mono mt-2 text-3xl font-semibold text-ink">
                      {k.val}
                    </p>
                  </div>
                ))}
              </div>
              <AnalyticsDashboard
                refreshSignal={refreshSignal}
                onDataMutated={() => setRefreshSignal((s) => s + 1)}
              />
            </div>
          )}

          {section === "patients" && (
            <div className="animate-fade-up space-y-6">
              <form
                onSubmit={handleAddPat}
                className="clinical-card grid gap-3 p-6 sm:grid-cols-4"
              >
                <input
                  required
                  value={newPatName}
                  onChange={(e) => setNewPatName(e.target.value)}
                  placeholder="Patient Name"
                  className="rounded-lg border px-3.5 py-2 text-xs"
                />
                <input
                  required
                  type="email"
                  value={newPatEmail}
                  onChange={(e) => setNewPatEmail(e.target.value)}
                  placeholder="Email"
                  className="rounded-lg border px-3.5 py-2 text-xs"
                />
                <input
                  value={newPatPhone}
                  onChange={(e) => setNewPatPhone(e.target.value)}
                  placeholder="Phone"
                  className="font-clinical-mono rounded-lg border px-3.5 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="btn-primary px-4 py-2 text-xs"
                >
                  + Register Patient
                </button>
              </form>
              <div className="clinical-card p-4 sm:p-6">
                {/* Mobile Card List */}
                <div className="space-y-3 md:hidden">
                  {patients.map((p) => (
                    <div key={p.id} className="rounded-xl border border-line bg-subtle p-4">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-ink">{p.name}</p>
                        <span className="pill-info font-clinical-mono shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold">
                          {p.patient_code}
                        </span>
                      </div>
                      <p className="mt-1 break-all text-xs text-ink-muted">{p.email}</p>
                      <p className="font-clinical-mono mt-1 text-xs text-ink-muted">{p.phone}</p>
                      {p.allergies && (
                        <p className="pill-warn mt-2 inline-block rounded-md px-2 py-0.5 text-[11px] font-medium">
                          Allergy: {p.allergies}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
                <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      <th className="py-3 pr-4">ID</th>
                      <th className="py-3 pr-4">Name</th>
                      <th className="py-3 pr-4">Email</th>
                      <th className="py-3 pr-4">Phone</th>
                      <th className="py-3">Allergies</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {patients.map((p) => (
                      <tr key={p.id} className="transition-colors hover:bg-subtle">
                        <td className="font-clinical-mono py-3.5 pr-4 font-semibold text-accent">
                          {p.patient_code}
                        </td>
                        <td className="py-3.5 pr-4 font-medium text-ink">
                          {p.name}
                        </td>
                        <td className="py-3.5 pr-4 text-ink-muted">{p.email}</td>
                        <td className="font-clinical-mono py-3.5 pr-4 text-ink-muted">
                          {p.phone}
                        </td>
                        <td className="py-3.5 text-status-warn-fg">
                          {p.allergies || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>
            </div>
          )}

          {section === "doctors" && (
            <div className="animate-fade-up space-y-6">
              <form
                onSubmit={handleAddDoc}
                className="clinical-card grid gap-3 p-6 sm:grid-cols-5"
              >
                <input
                  required
                  value={newDocName}
                  onChange={(e) => setNewDocName(e.target.value)}
                  placeholder="Dr. Full Name"
                  className="rounded-lg border px-3.5 py-2 text-xs"
                />
                <input
                  required
                  type="email"
                  value={newDocEmail}
                  onChange={(e) => setNewDocEmail(e.target.value)}
                  placeholder="Doctor Email"
                  className="rounded-lg border px-3.5 py-2 text-xs"
                />
                <select
                  value={newDocDeptId}
                  onChange={(e) => setNewDocDeptId(e.target.value)}
                  className="rounded-lg border px-3.5 py-2 text-xs"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.department_name}
                    </option>
                  ))}
                </select>
                <input
                  value={newDocRoom}
                  onChange={(e) => setNewDocRoom(e.target.value)}
                  placeholder="Room"
                  className="rounded-lg border px-3.5 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="btn-primary px-4 py-2 text-xs"
                >
                  + Add Doctor
                </button>
              </form>
              <div className="clinical-card p-4 sm:p-6">
                {/* Mobile Card List */}
                <div className="space-y-3 md:hidden">
                  {doctors.map((d) => (
                    <div key={d.id} className="rounded-xl border border-line bg-subtle p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-ink">{d.name}</p>
                          <p className="text-xs text-ink-muted">{d.department} · {d.room_number}</p>
                        </div>
                        <span className="pill-ok shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold">
                          {d.status}
                        </span>
                      </div>
                      <p className="font-clinical-mono mt-2 text-xs font-semibold text-accent">
                        {d.doctor_code}
                      </p>
                      <p className="mt-0.5 break-all text-xs text-ink-muted">{d.email}</p>
                    </div>
                  ))}
                </div>
                <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[650px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      <th className="py-3 pr-4">Code</th>
                      <th className="py-3 pr-4">Name</th>
                      <th className="py-3 pr-4">Department</th>
                      <th className="py-3 pr-4">Email</th>
                      <th className="py-3 pr-4">Room</th>
                      <th className="py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {doctors.map((d) => (
                      <tr key={d.id} className="transition-colors hover:bg-subtle">
                        <td className="font-clinical-mono py-3.5 pr-4 font-semibold text-accent">
                          {d.doctor_code}
                        </td>
                        <td className="py-3.5 pr-4 font-medium text-ink">
                          {d.name}
                        </td>
                        <td className="py-3.5 pr-4 text-ink-muted">
                          {d.department}
                        </td>
                        <td className="py-3.5 pr-4 text-ink-muted">{d.email}</td>
                        <td className="py-3.5 pr-4 text-ink-muted">
                          {d.room_number}
                        </td>
                        <td className="py-3.5">
                          <span className="pill-ok rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                            {d.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>
            </div>
          )}

          {section === "departments" && (
            <div className="animate-fade-up space-y-6">
              <form
                onSubmit={handleAddDept}
                className="clinical-card grid gap-3 p-6 sm:grid-cols-3"
              >
                <input
                  required
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  placeholder="Department Name"
                  className="rounded-lg border px-3.5 py-2 text-xs"
                />
                <input
                  value={newDeptDesc}
                  onChange={(e) => setNewDeptDesc(e.target.value)}
                  placeholder="Description"
                  className="rounded-lg border px-3.5 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="btn-primary px-4 py-2 text-xs"
                >
                  + Add Department
                </button>
              </form>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {departments.map((d) => (
                  <div key={d.id} className="clinical-card p-6">
                    <p className="text-base font-semibold text-ink">
                      {d.department_name}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                      {d.description}
                    </p>
                    <p className="font-clinical-mono mt-3 text-xs font-semibold text-accent">
                      {d.doctor_count} doctor(s)
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === "appointments" && (
            <div className="clinical-card animate-fade-up p-4 sm:p-6">
              <div className="space-y-3 md:hidden">
                {appointments.map((a) => (
                  <div key={a.id} className="rounded-xl border border-line bg-subtle p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="pill-info font-clinical-mono rounded-md px-2 py-0.5 text-xs font-semibold">
                        {a.token_label}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          a.status === "Completed"
                            ? "pill-ok"
                            : a.status === "Waiting"
                            ? "pill-warn"
                            : a.status === "Cancelled"
                            ? "pill-err"
                            : "pill-info"
                        }`}
                      >
                        {a.status}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-ink">
                      {a.patient_name}{" "}
                      <span className="font-clinical-mono text-xs text-ink-muted">
                        ({a.patient_code})
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">{a.doctor_name}</p>
                    <p className="font-clinical-mono mt-1 text-xs text-ink-muted">
                      {a.date} · {a.time}
                    </p>
                  </div>
                ))}
              </div>
              <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[650px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    <th className="py-3 pr-4">Token</th>
                    <th className="py-3 pr-4">Patient</th>
                    <th className="py-3 pr-4">Doctor</th>
                    <th className="py-3 pr-4">Date &amp; Time</th>
                    <th className="py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {appointments.map((a) => (
                    <tr key={a.id} className="transition-colors hover:bg-subtle">
                      <td className="font-clinical-mono py-3.5 pr-4 font-semibold text-accent">
                        {a.token_label}
                      </td>
                      <td className="py-3.5 pr-4 font-medium text-ink">
                        {a.patient_name}{" "}
                        <span className="font-clinical-mono text-ink-muted">
                          ({a.patient_code})
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 text-ink-muted">
                        {a.doctor_name}
                      </td>
                      <td className="font-clinical-mono py-3.5 pr-4 text-ink-muted">
                        {a.date} {a.time}
                      </td>
                      <td className="py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            a.status === "Completed"
                              ? "pill-ok"
                              : a.status === "Waiting"
                              ? "pill-warn"
                              : a.status === "Cancelled"
                              ? "pill-err"
                              : "pill-info"
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}

          {section === "users" && (
            <div className="clinical-card animate-fade-up p-4 sm:p-6">
              <div className="space-y-3 md:hidden">
                {users.map((u) => (
                  <div key={u.id} className="rounded-xl border border-line bg-subtle p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{u.name}</p>
                        <p className="break-all text-xs text-ink-muted">{u.email}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          u.status === "active" ? "pill-ok" : "pill-err"
                        }`}
                      >
                        {u.status}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="pill-info rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
                        {u.role}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleUserStatus(u)}
                        className={
                          u.status === "active"
                            ? "btn-danger"
                            : "btn-secondary px-3 py-1.5 text-xs"
                        }
                      >
                        {u.status === "active" ? "Deactivate" : "Activate"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[620px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    <th className="py-3 pr-4">Name</th>
                    <th className="py-3 pr-4">Email</th>
                    <th className="py-3 pr-4">Role</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {users.map((u) => (
                    <tr key={u.id} className="transition-colors hover:bg-subtle">
                      <td className="py-3.5 pr-4 font-medium text-ink">
                        {u.name}
                      </td>
                      <td className="py-3.5 pr-4 text-ink-muted">{u.email}</td>
                      <td className="py-3.5 pr-4">
                        <span className="pill-info rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            u.status === "active" ? "pill-ok" : "pill-err"
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => toggleUserStatus(u)}
                          className={
                            u.status === "active"
                              ? "btn-danger"
                              : "btn-secondary px-3 py-1.5 text-xs"
                          }
                        >
                          {u.status === "active" ? "Deactivate" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}

          {section === "analytics" && (
            <AnalyticsDashboard
              refreshSignal={refreshSignal}
              onDataMutated={() => setRefreshSignal((s) => s + 1)}
            />
          )}

          {section === "tools" && (
            <DataManagerForms
              refreshSignal={refreshSignal}
              onDataMutated={() => setRefreshSignal((s) => s + 1)}
            />
          )}

          {section === "audit" && (
            <div className="clinical-card animate-fade-up p-4 sm:p-6">
              <div className="space-y-3 md:hidden">
                {auditLogs.map((l) => (
                  <div key={l.id} className="rounded-xl border border-line bg-subtle p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="pill-warn rounded-md px-2 py-0.5 text-[10px] font-semibold">
                        {l.action}
                      </span>
                      <span className="font-clinical-mono text-[10px] text-ink-muted">
                        {l.created_at.slice(0, 16).replace("T", " ")}
                      </span>
                    </div>
                    <p className="font-clinical-mono mt-1.5 text-xs font-medium text-ink">
                      {l.entity_type} #{l.entity_id || "—"}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">{l.details || "—"}</p>
                  </div>
                ))}
              </div>
              <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[650px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    <th className="py-3 pr-4">Time (UTC)</th>
                    <th className="py-3 pr-4">Action</th>
                    <th className="py-3 pr-4">Entity</th>
                    <th className="py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {auditLogs.map((l) => (
                    <tr key={l.id} className="transition-colors hover:bg-subtle">
                      <td className="font-clinical-mono py-3.5 pr-4 text-ink-muted">
                        {l.created_at.slice(0, 19).replace("T", " ")}
                      </td>
                      <td className="py-3.5 pr-4">
                        <span className="pill-warn rounded-md px-2 py-0.5 text-[11px] font-semibold">
                          {l.action}
                        </span>
                      </td>
                      <td className="font-clinical-mono py-3.5 pr-4 text-ink">
                        {l.entity_type} #{l.entity_id || "—"}
                      </td>
                      <td className="py-3.5 text-ink-muted">
                        {l.details || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom App Navigation Bar */}
      <nav
        aria-label="Admin mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 shadow-[0_-4px_16px_-8px_rgba(15,42,54,0.12)] lg:hidden"
      >
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: "dashboard" as Section, label: t.admin.mobile.home, icon: LayoutDashboard },
            { id: "patients" as Section, label: t.admin.mobile.patients, icon: Users },
            { id: "doctors" as Section, label: t.admin.mobile.doctors, icon: Stethoscope },
            { id: "appointments" as Section, label: t.admin.mobile.appts, icon: Calendar },
            { id: "tools" as Section, label: t.admin.mobile.tools, icon: FileUp },
          ].map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => setSection(item.id)}
                className={`btn-ghost flex-col gap-0.5 px-1 py-2 text-[10px] font-semibold ${
                  active
                    ? "bg-accent-soft text-accent-soft-fg hover:bg-accent-soft hover:text-accent-soft-fg"
                    : "text-ink-muted"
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
