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

      {/* Calm Enterprise Admin Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-surface p-4 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-6 flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-fg">
              <ShieldCheck className="h-4 w-4" strokeWidth={2.25} />
            </div>
            <div>
              <p className="text-sm font-bold text-ink">CarePlus Connect</p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                Admin &amp; DB
              </p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-ink-muted hover:bg-subtle lg:hidden"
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
                className={`btn-press flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                  active
                    ? "bg-accent-soft font-semibold text-accent-soft-fg"
                    : "text-ink-muted hover:bg-subtle hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.85} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <button
          onClick={handleLogout}
          className="btn-press mt-4 flex items-center gap-3 rounded-lg border border-line bg-subtle px-3 py-2.5 text-sm font-medium text-ink-muted transition-colors duration-150 hover:border-status-err-line hover:bg-status-err hover:text-status-err-fg"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line px-4 py-3 backdrop-blur-md sm:px-6"
          style={{ backgroundColor: "var(--header-bg)" }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="rounded-lg p-1.5 text-ink-muted hover:bg-subtle lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-ink sm:text-base">
                {NAV.find((n) => n.id === section)?.label}
              </h2>
              <p className="truncate text-[11px] text-ink-muted">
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
            <div className="hidden sm:flex">
              <LanguageSelector compact />
            </div>
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 sm:p-6">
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
                  { label: "Total Users", val: overview.counts.users },
                  { label: "Patients", val: overview.counts.patients },
                  { label: "Doctors", val: overview.counts.doctors },
                  { label: "Departments", val: overview.counts.departments },
                  { label: "Today's Appts", val: overview.counts.appointments_today },
                  { label: "Waiting Now", val: overview.counts.waiting_today },
                  { label: "Consultations", val: overview.counts.consultations },
                ].map((k) => (
                  <div key={k.label} className="clinical-card p-6">
                    <p className="text-xs font-medium text-ink-muted">{k.label}</p>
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
                  className="btn-press rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
                >
                  + Register Patient
                </button>
              </form>
              <div className="clinical-card overflow-x-auto p-6">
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
                  className="btn-press rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
                >
                  + Add Doctor
                </button>
              </form>
              <div className="clinical-card overflow-x-auto p-6">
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
                  className="btn-press rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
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
            <div className="clinical-card animate-fade-up overflow-x-auto p-6">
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
          )}

          {section === "users" && (
            <div className="clinical-card animate-fade-up overflow-x-auto p-6">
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
                          onClick={() => toggleUserStatus(u)}
                          className="btn-press rounded-lg border border-line-strong bg-surface px-3 py-1 text-[11px] font-semibold text-ink transition-colors hover:bg-subtle"
                        >
                          {u.status === "active" ? "Deactivate" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
            <div className="clinical-card animate-fade-up overflow-x-auto p-6">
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
          )}
        </main>
      </div>
    </div>
  );
}
