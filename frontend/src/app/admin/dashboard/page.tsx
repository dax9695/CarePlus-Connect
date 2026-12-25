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

  // Quick creation forms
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
      <div className="flex min-h-screen items-center justify-center text-slate-300">
        <RefreshCw className="mr-2 h-5 w-5 animate-spin text-violet-400" />
        Verifying Admin session...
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
      {/* Dedicated Admin Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-violet-500/20 bg-[#120E21] p-4 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-6 flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-white">CarePlus Connect</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
                Admin Portal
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
                    ? "bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white shadow-sm"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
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
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-violet-500/20 bg-[#141024]/85 px-4 py-3.5 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-slate-300">
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h2 className="text-base font-extrabold text-white sm:text-lg">
                {NAV.find((n) => n.id === section)?.label}
              </h2>
              <p className="text-xs text-violet-300">
                {user?.name} · {overview?.db_engine || "Checking DB..."}
              </p>
            </div>
          </div>
          <ThemeToggle />
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 sm:p-6">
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

          {/* OVERVIEW */}
          {section === "dashboard" && overview && (
            <div className="animate-fade-up space-y-6">
              {/* Operations Command Center Banner */}
              <div className="card-3d relative overflow-hidden rounded-3xl">
                <img
                  src="/images/portal-admin.jpg"
                  alt="Zydus Hospital Operations Command Center"
                  className="h-44 w-full object-cover sm:h-52"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#120E21]/95 via-[#120E21]/70 to-transparent" />
                <div className="absolute inset-y-0 left-0 flex flex-col justify-center p-6 sm:p-8">
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-violet-500/25 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-violet-200 backdrop-blur-sm">
                    Hospital Operations Command
                  </span>
                  <h3 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
                    Campus-Wide OPD Oversight
                  </h3>
                  <p className="mt-1 max-w-xl text-xs text-slate-200 sm:text-sm">
                    Monitor live queue bottlenecks, manage staff & departments, upload lab PDFs with Gemini AI, and inspect full security audit logs.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                {[
                  { label: "Total Users", val: overview.counts.users, cls: "text-cyan-300", bar: "from-cyan-400 to-sky-500" },
                  { label: "Patients", val: overview.counts.patients, cls: "text-emerald-300", bar: "from-emerald-400 to-teal-500" },
                  { label: "Doctors", val: overview.counts.doctors, cls: "text-sky-300", bar: "from-sky-400 to-indigo-500" },
                  { label: "Departments", val: overview.counts.departments, cls: "text-violet-300", bar: "from-violet-400 to-fuchsia-500" },
                  { label: "Today's Appts", val: overview.counts.appointments_today, cls: "text-amber-300", bar: "from-amber-400 to-orange-500" },
                  { label: "Waiting Now", val: overview.counts.waiting_today, cls: "text-rose-300", bar: "from-rose-500 to-red-500" },
                  { label: "Consultations", val: overview.counts.consultations, cls: "text-teal-300", bar: "from-teal-400 to-emerald-500" },
                ].map((k, idx) => (
                  <div
                    key={k.label}
                    style={{ animationDelay: `${idx * 50}ms` }}
                    className="card-3d animate-scale-in relative overflow-hidden rounded-2xl p-5"
                  >
                    <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${k.bar}`} />
                    <p className="text-xs font-semibold text-slate-400">{k.label}</p>
                    <p className={`tabular-nums mt-1.5 text-3xl font-extrabold ${k.cls}`}>{k.val}</p>
                  </div>
                ))}
              </div>
              <AnalyticsDashboard
                refreshSignal={refreshSignal}
                onDataMutated={() => setRefreshSignal((s) => s + 1)}
              />
            </div>
          )}

          {/* PATIENTS */}
          {section === "patients" && (
            <div className="animate-fade-up space-y-5">
              <form onSubmit={handleAddPat} className="glass-panel grid gap-3 rounded-2xl p-5 sm:grid-cols-4">
                <input required value={newPatName} onChange={(e) => setNewPatName(e.target.value)} placeholder="Patient Name" className="rounded-xl border px-3 py-2 text-xs" />
                <input required type="email" value={newPatEmail} onChange={(e) => setNewPatEmail(e.target.value)} placeholder="Email" className="rounded-xl border px-3 py-2 text-xs" />
                <input value={newPatPhone} onChange={(e) => setNewPatPhone(e.target.value)} placeholder="Phone" className="rounded-xl border px-3 py-2 text-xs" />
                <button type="submit" className="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2 text-xs font-bold text-white">+ Register Patient</button>
              </form>
              <div className="glass-panel overflow-x-auto rounded-2xl p-5">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400">
                      <th className="py-2 pr-3">ID</th><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Email</th><th className="py-2 pr-3">Phone</th><th className="py-2">Allergies</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {patients.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 font-bold text-emerald-300">{p.patient_code}</td>
                        <td className="py-2.5 pr-3 font-semibold text-white">{p.name}</td>
                        <td className="py-2.5 pr-3 text-slate-300">{p.email}</td>
                        <td className="py-2.5 pr-3 text-slate-300">{p.phone}</td>
                        <td className="py-2.5 text-amber-300">{p.allergies || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* DOCTORS */}
          {section === "doctors" && (
            <div className="animate-fade-up space-y-5">
              <form onSubmit={handleAddDoc} className="glass-panel grid gap-3 rounded-2xl p-5 sm:grid-cols-5">
                <input required value={newDocName} onChange={(e) => setNewDocName(e.target.value)} placeholder="Dr. Full Name" className="rounded-xl border px-3 py-2 text-xs" />
                <input required type="email" value={newDocEmail} onChange={(e) => setNewDocEmail(e.target.value)} placeholder="Doctor Email" className="rounded-xl border px-3 py-2 text-xs" />
                <select value={newDocDeptId} onChange={(e) => setNewDocDeptId(e.target.value)} className="rounded-xl border px-3 py-2 text-xs">
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.department_name}</option>)}
                </select>
                <input value={newDocRoom} onChange={(e) => setNewDocRoom(e.target.value)} placeholder="Room" className="rounded-xl border px-3 py-2 text-xs" />
                <button type="submit" className="rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2 text-xs font-bold text-white">+ Add Doctor</button>
              </form>
              <div className="glass-panel overflow-x-auto rounded-2xl p-5">
                <table className="w-full min-w-[650px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400">
                      <th className="py-2 pr-3">Code</th><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Department</th><th className="py-2 pr-3">Email</th><th className="py-2 pr-3">Room</th><th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {doctors.map((d) => (
                      <tr key={d.id}>
                        <td className="py-2.5 pr-3 font-bold text-sky-300">{d.doctor_code}</td>
                        <td className="py-2.5 pr-3 font-semibold text-white">{d.name}</td>
                        <td className="py-2.5 pr-3 text-slate-300">{d.department}</td>
                        <td className="py-2.5 pr-3 text-slate-300">{d.email}</td>
                        <td className="py-2.5 pr-3 text-slate-300">{d.room_number}</td>
                        <td className="py-2.5 text-emerald-300">{d.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* DEPARTMENTS */}
          {section === "departments" && (
            <div className="animate-fade-up space-y-5">
              <form onSubmit={handleAddDept} className="glass-panel grid gap-3 rounded-2xl p-5 sm:grid-cols-3">
                <input required value={newDeptName} onChange={(e) => setNewDeptName(e.target.value)} placeholder="Department Name" className="rounded-xl border px-3 py-2 text-xs" />
                <input value={newDeptDesc} onChange={(e) => setNewDeptDesc(e.target.value)} placeholder="Description" className="rounded-xl border px-3 py-2 text-xs" />
                <button type="submit" className="rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 py-2 text-xs font-bold text-white">+ Add Department</button>
              </form>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {departments.map((d) => (
                  <div key={d.id} className="glass-panel rounded-2xl p-4">
                    <p className="font-bold text-white">{d.department_name}</p>
                    <p className="mt-1 text-xs text-slate-400">{d.description}</p>
                    <p className="mt-2 text-xs font-bold text-violet-300">{d.doctor_count} doctor(s)</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* APPOINTMENTS */}
          {section === "appointments" && (
            <div className="glass-panel animate-fade-up overflow-x-auto rounded-2xl p-5">
              <table className="w-full min-w-[650px] text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2 pr-3">Token</th><th className="py-2 pr-3">Patient</th><th className="py-2 pr-3">Doctor</th><th className="py-2 pr-3">Date & Time</th><th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {appointments.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 pr-3 font-bold text-cyan-300">{a.token_label}</td>
                      <td className="py-2.5 pr-3 text-white">{a.patient_name} ({a.patient_code})</td>
                      <td className="py-2.5 pr-3 text-slate-300">{a.doctor_name}</td>
                      <td className="py-2.5 pr-3 text-slate-300">{a.date} {a.time}</td>
                      <td className="py-2.5 font-bold text-amber-300">{a.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* USERS */}
          {section === "users" && (
            <div className="glass-panel animate-fade-up overflow-x-auto rounded-2xl p-5">
              <table className="w-full min-w-[620px] text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Email</th><th className="py-2 pr-3">Role</th><th className="py-2 pr-3">Status</th><th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-3 font-semibold text-white">{u.name}</td>
                      <td className="py-2.5 pr-3 text-slate-300">{u.email}</td>
                      <td className="py-2.5 pr-3 uppercase text-violet-300 font-bold">{u.role}</td>
                      <td className={`py-2.5 pr-3 font-bold ${u.status === "active" ? "text-emerald-300" : "text-rose-300"}`}>{u.status}</td>
                      <td className="py-2.5 text-right">
                        <button onClick={() => toggleUserStatus(u)} className="rounded-lg bg-white/10 px-3 py-1 text-[11px] font-semibold text-white hover:bg-white/20">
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

          {/* AUDIT LOGS */}
          {section === "audit" && (
            <div className="glass-panel animate-fade-up overflow-x-auto rounded-2xl p-5">
              <table className="w-full min-w-[650px] text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2 pr-3">Time (UTC)</th><th className="py-2 pr-3">Action</th><th className="py-2 pr-3">Entity</th><th className="py-2">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {auditLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 pr-3 text-slate-400">{l.created_at.slice(0, 19).replace("T", " ")}</td>
                      <td className="py-2 pr-3 font-bold text-amber-300">{l.action}</td>
                      <td className="py-2 pr-3 text-slate-200">{l.entity_type} #{l.entity_id || "—"}</td>
                      <td className="py-2 text-slate-300">{l.details || "—"}</td>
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
