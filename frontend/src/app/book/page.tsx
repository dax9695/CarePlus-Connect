"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  Stethoscope,
  User,
  UserPlus,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TimeSlotPicker } from "@/components/TimeSlotPicker";
import { portalApi, type AuthUser } from "@/lib/portal-api";

function format12Hour(hhmm: string): string {
  if (!hhmm) return "";
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  if (Number.isNaN(h)) return hhmm;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${mStr || "00"} ${period}`;
}

function getPasswordChecks(pw: string) {
  return [
    { label: "At least 8 characters", ok: pw.length >= 8 },
    { label: "1 lowercase letter (a-z)", ok: /[a-z]/.test(pw) },
    { label: "1 uppercase letter (A-Z)", ok: /[A-Z]/.test(pw) },
    { label: "1 number (0-9)", ok: /[0-9]/.test(pw) },
    { label: "1 special character (!@#$%)", ok: /[^A-Za-z0-9]/.test(pw) },
  ];
}

function PasswordChecklist({ password }: { password: string }) {
  const checks = getPasswordChecks(password);
  const allOk = checks.every((c) => c.ok);
  return (
    <div className="rounded-xl border border-white/10 bg-[#141920]/80 p-3">
      <p
        className={`mb-1.5 text-[11px] font-bold ${
          password.length === 0
            ? "text-slate-400"
            : allOk
            ? "text-emerald-300"
            : "text-amber-300"
        }`}
      >
        {password.length === 0
          ? "Password rules (all required):"
          : allOk
          ? "Strong password verified"
          : "Please satisfy all password rules"}
      </p>
      <ul className="grid grid-cols-1 gap-1 text-[11px] sm:grid-cols-2">
        {checks.map((c) => (
          <li
            key={c.label}
            className={`flex items-center gap-1.5 ${
              c.ok ? "text-emerald-300" : "text-slate-400"
            }`}
          >
            <CheckCircle2
              className={`h-3.5 w-3.5 shrink-0 ${
                c.ok ? "text-emerald-400" : "text-slate-600"
              }`}
            />
            <span>{c.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BookAppointmentContent() {
  const router = useRouter();
  const params = useSearchParams();
  const initialDeptName = params.get("dept") || "";

  const [checkingAuth, setCheckingAuth] = useState<boolean>(true);
  const [user, setUser] = useState<AuthUser | null>(null);

  // Patient-only Auth State (NO Doctor / Admin tabs!)
  const [authMode, setAuthMode] = useState<"login" | "register" | "forgot">(
    "login"
  );
  const [fullName, setFullName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [gender, setGender] = useState<string>("Male");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPw, setShowPw] = useState<boolean>(false);

  // Forgot password state (patient-only)
  const [resetStep, setResetStep] = useState<1 | 2>(1);
  const [resetCode, setResetCode] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");
  const [showNewPw, setShowNewPw] = useState<boolean>(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Booking State
  const [departments, setDepartments] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [slots, setSlots] = useState<any[]>([]);
  const [slotsLoading, setSlotsLoading] = useState<boolean>(false);
  const [deptId, setDeptId] = useState<string>("");
  const [doctorId, setDoctorId] = useState<string>("");
  const [apptDate, setApptDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [selectedSlot, setSelectedSlot] = useState<string>("");
  const [reason, setReason] = useState<string>("");

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [booked, setBooked] = useState<any>(null);

  // Check existing patient session (ignore Doctor/Admin sessions on this page)
  useEffect(() => {
    portalApi
      .me()
      .then((res) => {
        if (res.user.role === "patient") {
          setUser(res.user);
        }
      })
      .catch(() => null)
      .finally(() => setCheckingAuth(false));
  }, []);

  // Load departments from live MySQL DB
  useEffect(() => {
    portalApi
      .patientDepartments()
      .then((list) => {
        setDepartments(list);
        if (list.length > 0) {
          const match = initialDeptName
            ? list.find(
                (d) =>
                  d.department_name.toLowerCase() ===
                  initialDeptName.toLowerCase()
              )
            : null;
          setDeptId(String((match || list[0]).id));
        }
      })
      .catch(() => {
        if (user) {
          setError("Could not load departments from hospital server.");
        }
      });
  }, [initialDeptName, user]);

  // Load doctors for selected department
  useEffect(() => {
    if (!deptId) return;
    portalApi.patientDoctors(Number(deptId)).then((list) => {
      setDoctors(list);
      setDoctorId(list[0] ? String(list[0].id) : "");
    });
  }, [deptId]);

  // Load real-time available slots from MySQL
  const loadSlots = useCallback(async (docId: string, dStr: string) => {
    if (!docId || !dStr) return;
    setSlotsLoading(true);
    try {
      const res = await portalApi.patientSlots(Number(docId), dStr);
      const list = res.slots || [];
      setSlots(list);
      setSelectedSlot((prev) => {
        if (prev && list.some((s: any) => s.time === prev && s.available)) {
          return prev;
        }
        const firstOpen = list.find((s: any) => s.available);
        return firstOpen ? firstOpen.time : "";
      });
    } catch {
      setSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSlots(doctorId, apptDate);
  }, [doctorId, apptDate, loadSlots]);

  // Patient Login / Register submit
  const handlePatientAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAuthNotice(null);

    if (authMode === "forgot") {
      setLoading(true);
      try {
        if (resetStep === 1) {
          const res = await portalApi.forgotPassword(email.trim());
          setAuthNotice(
            res.dev_reset_code
              ? `${res.message} (Dev code: ${res.dev_reset_code})`
              : res.message
          );
          if (res.dev_reset_code) {
            setResetCode(res.dev_reset_code);
          }
          setResetStep(2);
        } else {
          if (!getPasswordChecks(newPassword).every((c) => c.ok)) {
            setError("Please satisfy all password rules for your new password.");
            setLoading(false);
            return;
          }
          const res = await portalApi.resetPassword({
            email: email.trim(),
            reset_code: resetCode.trim(),
            new_password: newPassword,
          });
          setAuthNotice(res.message || "Password reset successful. Please sign in.");
          setAuthMode("login");
          setResetStep(1);
          setResetCode("");
          setNewPassword("");
          setPassword("");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not reset password.");
      } finally {
        setLoading(false);
      }
      return;
    }

    if (authMode === "register") {
      if (!getPasswordChecks(password).every((c) => c.ok)) {
        setError("Please satisfy all password rules before registering.");
        return;
      }
    }

    setLoading(true);
    try {
      if (authMode === "register") {
        const res = await portalApi.registerPatient({
          name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          gender,
        });
        setUser(res.user);
      } else {
        const res = await portalApi.login(email.trim(), password, "patient");
        setUser(res.user);
      }
      setPassword("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Login failed. Only patient accounts can sign in here."
      );
    } finally {
      setLoading(false);
    }
  };

  // Confirm OPD appointment
  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctorId || !selectedSlot) {
      setError("Please select a doctor and an available time slot.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await portalApi.bookAppointment({
        doctor_id: Number(doctorId),
        appointment_date: apptDate,
        appointment_time: selectedSlot,
        reason,
      });
      setBooked(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Booking failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await portalApi.logout();
    setUser(null);
    setBooked(null);
    setAuthMode("login");
    setError(null);
    setAuthNotice("Signed out. Please login again to book a visit.");
  };

  const activeDoctor = doctors.find((d) => String(d.id) === doctorId);

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      {/* Patient-Only Clean Header (ZERO Doctor/Admin links!) */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0D1117]/95">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="glow-teal flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-teal-500 text-white">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-extrabold leading-tight text-white">
                CarePlus <span className="text-cyan-300">Connect</span>
              </p>
              <p className="text-[10px] font-medium text-slate-400">
                Patient OPD Appointment Booking
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        {checkingAuth ? (
          <div className="flex min-h-[40vh] items-center justify-center">
            <RefreshCw className="h-6 w-6 animate-spin text-cyan-300" />
          </div>
        ) : booked ? (
          /* STEP 3: BOOKING CONFIRMED */
          <div className="card-3d animate-scale-in mx-auto max-w-xl rounded-3xl p-8 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <p className="mt-4 text-xs font-bold uppercase tracking-wider text-emerald-300">
              Appointment Confirmed
            </p>
            <h1 className="mt-1 text-3xl font-extrabold text-white">
              Token {booked.token_label}
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              {booked.doctor_name} · {booked.department}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {booked.appointment_date} at {booked.appointment_time} ·{" "}
              {booked.room_number}
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-[#141920] p-4 text-xs">
              <div>
                <p className="text-slate-400">Patients Ahead</p>
                <p className="tabular-nums mt-1 text-xl font-extrabold text-white">
                  {booked.patients_ahead}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Est. Wait Time</p>
                <p className="tabular-nums mt-1 text-xl font-extrabold text-cyan-300">
                  {booked.estimated_wait_mins} min
                </p>
              </div>
            </div>
            <button
              onClick={() => router.push("/patient/dashboard")}
              className="btn-press glow-teal mt-6 w-full rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 py-3.5 text-sm font-bold text-white"
            >
              Track Live Queue in My Dashboard
            </button>
          </div>
        ) : !user ? (
          /* STEP 1: MANDATORY NOTICE + PATIENT-ONLY LOGIN / REGISTER PAGE */
          <div className="animate-fade-up mx-auto max-w-2xl space-y-5">
            {/* Prominent First-Login / Registration Notification */}
            <div className="flex items-start gap-3.5 rounded-2xl border border-amber-400/40 bg-amber-500/15 p-4 text-amber-100 shadow-lg">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-amber-200">
                  Login or Register Required to Book an Appointment
                </p>
                <p className="text-xs leading-relaxed text-amber-100/90">
                  To book an OPD visit and receive your personal digital token,
                  please <strong>login</strong> or <strong>register as a patient</strong> first.
                  {initialDeptName ? (
                    <>
                      {" "}
                      Your selected department (<strong>{initialDeptName}</strong>) is saved and will open automatically after sign-in.
                    </>
                  ) : null}
                </p>
              </div>
            </div>

            {/* Dedicated Patient-Only Login / Register Card (NO Doctor or Admin tabs!) */}
            <div className="card-3d overflow-hidden rounded-3xl">
              <div className="grid sm:grid-cols-12">
                {/* Compact visual side header */}
                <div className="relative hidden flex-col justify-between bg-slate-950 p-6 sm:col-span-5 sm:flex">
                  <img
                    src="/images/portal-patient.jpg"
                    alt="Patient lounge at CarePlus Connect"
                    className="absolute inset-0 h-full w-full object-cover opacity-55"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/65 to-slate-950/40" />
                  <div className="relative">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/25 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-200 backdrop-blur-sm">
                      <User className="h-3 w-3" />
                      Patients Only
                    </span>
                  </div>
                  <div className="relative space-y-2">
                    <h2 className="text-xl font-extrabold leading-snug text-white">
                      Book Your OPD Visit in Seconds
                    </h2>
                    <p className="text-xs leading-relaxed text-slate-200">
                      Sign in with your patient account or register a new profile to choose your doctor, date, and live time slot.
                    </p>
                  </div>
                </div>

                {/* Patient-only auth form */}
                <div className="p-5 sm:col-span-7 sm:p-7">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                        Patient Account
                      </p>
                      <h1 className="text-xl font-extrabold text-white">
                        {authMode === "login"
                          ? "Patient Sign In"
                          : authMode === "register"
                          ? "Patient Registration"
                          : "Reset Patient Password"}
                      </h1>
                    </div>
                  </div>

                  {/* Only Login / Register Tabs — ZERO Doctor / Admin tabs */}
                  {authMode !== "forgot" && (
                    <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#141920] p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode("login");
                          setError(null);
                          setAuthNotice(null);
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold transition ${
                          authMode === "login"
                            ? "bg-gradient-to-r from-cyan-500 to-teal-500 text-white shadow-sm"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        <Lock className="h-3.5 w-3.5" />
                        Patient Login
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode("register");
                          setError(null);
                          setAuthNotice(null);
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold transition ${
                          authMode === "register"
                            ? "bg-gradient-to-r from-cyan-500 to-teal-500 text-white shadow-sm"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        Register
                      </button>
                    </div>
                  )}

                  {error && (
                    <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
                      {error}
                    </div>
                  )}

                  {authNotice && (
                    <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-semibold text-emerald-200">
                      {authNotice}
                    </div>
                  )}

                  <form onSubmit={handlePatientAuth} className="space-y-3.5">
                    {authMode === "register" && (
                      <>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-300">
                            Full Name
                          </label>
                          <input
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Enter your full name"
                            className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
                          />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-bold text-slate-300">
                              Mobile Number
                            </label>
                            <input
                              required
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              placeholder="+91 98765 43210"
                              className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-bold text-slate-300">
                              Gender
                            </label>
                            <select
                              value={gender}
                              onChange={(e) => setGender(e.target.value)}
                              className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
                            >
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                        </div>
                      </>
                    )}

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-300">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          required
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="patient@zydus.local"
                          className="w-full rounded-xl border py-2.5 pl-10 pr-3.5 text-sm"
                        />
                      </div>
                    </div>

                    {authMode !== "forgot" && (
                      <div className="space-y-2">
                        <label className="mb-1 block text-xs font-bold text-slate-300">
                          Password
                        </label>
                        <div className="relative">
                          <input
                            required
                            type={showPw ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter password"
                            className="w-full rounded-xl border py-2.5 pl-3.5 pr-11 text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPw((v) => !v)}
                            aria-label={showPw ? "Hide password" : "Show password"}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                          >
                            {showPw ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>

                        {authMode === "login" && (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                setAuthMode("forgot");
                                setResetStep(1);
                                setError(null);
                                setAuthNotice(null);
                              }}
                              className="text-[11px] font-bold text-cyan-300 hover:underline"
                            >
                              Forgot Password?
                            </button>
                          </div>
                        )}

                        {authMode === "register" && (
                          <PasswordChecklist password={password} />
                        )}
                      </div>
                    )}

                    {authMode === "forgot" && resetStep === 2 && (
                      <div className="space-y-3">
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-300">
                            6-Digit Reset Code
                          </label>
                          <div className="relative">
                            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                              required
                              value={resetCode}
                              onChange={(e) => setResetCode(e.target.value)}
                              placeholder="Enter 6-digit code"
                              className="w-full rounded-xl border py-2.5 pl-10 pr-3.5 text-sm"
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="mb-1 block text-xs font-bold text-slate-300">
                            New Password
                          </label>
                          <div className="relative">
                            <input
                              required
                              type={showNewPw ? "text" : "password"}
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              placeholder="Create strong new password"
                              className="w-full rounded-xl border py-2.5 pl-3.5 pr-11 text-sm"
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewPw((v) => !v)}
                              aria-label={showNewPw ? "Hide password" : "Show password"}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                            >
                              {showNewPw ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                          <PasswordChecklist password={newPassword} />
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="btn-press glow-teal w-full rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 py-3 text-sm font-extrabold text-white transition hover:brightness-110 disabled:opacity-50"
                    >
                      {loading ? (
                        <span className="inline-flex items-center gap-2">
                          <RefreshCw className="h-4 w-4 animate-spin" />
                          Please wait...
                        </span>
                      ) : authMode === "login" ? (
                        "Login & Continue to Booking"
                      ) : authMode === "register" ? (
                        "Register & Continue to Booking"
                      ) : resetStep === 1 ? (
                        "Send Reset Code"
                      ) : (
                        "Update Password"
                      )}
                    </button>

                    <div className="flex items-center justify-between pt-1 text-xs text-slate-400">
                      {authMode === "forgot" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode("login");
                            setResetStep(1);
                            setError(null);
                            setAuthNotice(null);
                          }}
                          className="font-bold text-cyan-300 hover:underline"
                        >
                          Back to Patient Login
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode("login");
                            setEmail("patient@zydus.local");
                            setPassword("Patient@Zydus2026");
                            setError(null);
                            setAuthNotice(null);
                          }}
                          className="font-semibold text-cyan-300 hover:underline"
                        >
                          Auto-fill demo patient
                        </button>
                      )}
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* STEP 2: VERIFIED PATIENT — SHOW BOOKING FORM */
          <div className="animate-fade-up space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-xs text-emerald-100">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  Signed in as <strong className="text-white">{user.name}</strong>{" "}
                  ({user.email}) — ready to book your OPD appointment.
                </span>
              </div>
              <Link
                href="/patient/dashboard"
                className="font-bold text-cyan-300 hover:underline"
              >
                My Dashboard
              </Link>
            </div>

            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 px-3 py-1 text-xs font-bold text-cyan-300">
                <CalendarCheck className="h-3.5 w-3.5" />
                Patient Appointment Booking
              </span>
              <h1 className="mt-2 text-2xl font-extrabold text-white sm:text-4xl">
                Book Your OPD Visit
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Pick your department, specialist, date, and available time slot — receive an instant digital token.
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
                {error}
              </div>
            )}

            <form
              onSubmit={handleConfirmBooking}
              className="card-3d space-y-6 rounded-3xl p-5 sm:p-8"
            >
              {/* Department & Doctor */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-300">
                    <Stethoscope className="h-3.5 w-3.5 text-cyan-300" />
                    1. Select Department
                  </label>
                  <select
                    required
                    value={deptId}
                    onChange={(e) => setDeptId(e.target.value)}
                    className="w-full rounded-xl border px-4 py-3 text-sm font-semibold"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.department_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-300">
                    <User className="h-3.5 w-3.5 text-emerald-300" />
                    2. Select Specialist Doctor
                  </label>
                  <select
                    required
                    value={doctorId}
                    onChange={(e) => setDoctorId(e.target.value)}
                    className="w-full rounded-xl border px-4 py-3 text-sm font-semibold"
                  >
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.room_number})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {activeDoctor && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cyan-500/25 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-100">
                  <span>
                    <strong className="text-white">{activeDoctor.name}</strong> ·{" "}
                    {activeDoctor.qualification} · {activeDoctor.room_number}
                  </span>
                  <span className="font-bold text-emerald-300">
                    Avg Consult: {activeDoctor.consultation_duration} mins
                  </span>
                </div>
              )}

              {/* Date */}
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-300">
                  <Calendar className="h-3.5 w-3.5 text-amber-300" />
                  3. Choose Appointment Date
                </label>
                <input
                  type="date"
                  required
                  min={new Date().toISOString().slice(0, 10)}
                  value={apptDate}
                  onChange={(e) => setApptDate(e.target.value)}
                  className="w-full rounded-xl border px-4 py-3 text-sm font-semibold sm:w-64"
                />
              </div>

              {/* Live Available Slots (Real-World Session Grouped + Red Alert Booked) */}
              <TimeSlotPicker
                slots={slots}
                selectedSlot={selectedSlot}
                onSelect={setSelectedSlot}
                loading={slotsLoading}
                onRefresh={() => loadSlots(doctorId, apptDate)}
                label="4. Pick Available Time Slot"
              />

              {/* Optional Reason */}
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-300">
                  Reason for Visit (Optional)
                </label>
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g., Follow-up, BP check, routine consultation..."
                  className="w-full rounded-xl border px-4 py-3 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !doctorId || !selectedSlot}
                className="btn-press glow-teal w-full rounded-2xl bg-gradient-to-r from-cyan-500 to-teal-500 py-4 text-sm font-extrabold text-white transition hover:brightness-110 disabled:opacity-50"
              >
                {loading ? (
                  <span className="inline-flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Confirming...
                  </span>
                ) : selectedSlot ? (
                  `Confirm Appointment (${format12Hour(selectedSlot)}) & Get OPD Token`
                ) : (
                  "Select an Available Time Slot to Continue"
                )}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

export default function BookAppointmentPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <BookAppointmentContent />
    </Suspense>
  );
}
