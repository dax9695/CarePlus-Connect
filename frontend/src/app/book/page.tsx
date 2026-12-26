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
    <div className="rounded-lg border border-line bg-subtle p-3">
      <p
        className={`mb-1.5 text-[11px] font-semibold ${
          password.length === 0
            ? "text-ink-muted"
            : allOk
            ? "text-status-ok-fg"
            : "text-status-warn-fg"
        }`}
      >
        {password.length === 0
          ? "Password requirements:"
          : allOk
          ? "Strong password verified"
          : "Please satisfy all password rules"}
      </p>
      <ul className="grid grid-cols-1 gap-1 text-[11px] sm:grid-cols-2">
        {checks.map((c) => (
          <li
            key={c.label}
            className={`flex items-center gap-1.5 ${
              c.ok ? "text-status-ok-fg" : "text-ink-muted"
            }`}
          >
            <CheckCircle2
              className={`h-3.5 w-3.5 shrink-0 ${
                c.ok ? "text-status-ok-fg" : "text-ink-subtle"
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

  const [authMode, setAuthMode] = useState<"login" | "register" | "forgot">("login");
  const [fullName, setFullName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [gender, setGender] = useState<string>("Male");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPw, setShowPw] = useState<boolean>(false);

  const [resetStep, setResetStep] = useState<1 | 2>(1);
  const [resetCode, setResetCode] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");
  const [showNewPw, setShowNewPw] = useState<boolean>(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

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

  useEffect(() => {
    if (!deptId) return;
    portalApi.patientDoctors(Number(deptId)).then((list) => {
      setDoctors(list);
      setDoctorId(list[0] ? String(list[0].id) : "");
    });
  }, [deptId]);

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
          if (res.dev_reset_code) setResetCode(res.dev_reset_code);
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

    if (authMode === "register" && !getPasswordChecks(password).every((c) => c.ok)) {
      setError("Please satisfy all password rules before registering.");
      return;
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
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-surface shadow-[0_1px_3px_rgba(15,42,54,0.06)]">
        <div className="h-[3px] w-full bg-accent" />
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-fg">
              <Activity className="h-4 w-4" strokeWidth={2.25} />
            </div>
            <div>
              <p className="text-sm font-bold leading-tight text-ink">
                CarePlus <span className="text-accent">Connect</span>
              </p>
              <p className="text-[11px] text-ink-muted">
                Patient OPD Booking
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted transition-colors duration-150 hover:text-ink"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
            <Link
              href="/"
              aria-label="Back to home"
              className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink-muted transition-colors duration-150 hover:text-ink sm:px-3"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Back</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        {checkingAuth ? (
          <div className="flex min-h-[40vh] items-center justify-center">
            <RefreshCw className="h-5 w-5 animate-spin text-accent" />
          </div>
        ) : booked ? (
          <div className="clinical-card animate-scale-in mx-auto max-w-lg p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent-soft-fg">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-accent">
              Appointment Confirmed
            </p>
            <h1 className="mt-1 font-clinical-mono text-3xl font-semibold text-ink">
              Token {booked.token_label}
            </h1>
            <p className="mt-2 text-sm font-medium text-ink">
              {booked.doctor_name} · {booked.department}
            </p>
            <p className="font-clinical-mono mt-1 text-xs text-ink-muted">
              {booked.appointment_date} at {booked.appointment_time} ·{" "}
              {booked.room_number}
            </p>
            <div className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-line bg-subtle p-4 text-xs">
              <div>
                <p className="text-ink-muted">Patients Ahead</p>
                <p className="font-clinical-mono mt-1 text-xl font-semibold text-ink">
                  {booked.patients_ahead}
                </p>
              </div>
              <div>
                <p className="text-ink-muted">Est. Wait Time</p>
                <p className="font-clinical-mono mt-1 text-xl font-semibold text-accent">
                  {booked.estimated_wait_mins} min
                </p>
              </div>
            </div>
            <button
              onClick={() => router.push("/patient/dashboard")}
              className="btn-press mt-6 w-full rounded-lg bg-accent py-3 text-sm font-semibold text-accent-fg transition-colors duration-150 hover:bg-accent-hover"
            >
              Track Live Queue in Dashboard
            </button>
          </div>
        ) : !user ? (
          <div className="animate-fade-up mx-auto max-w-2xl space-y-5">
            <div className="pill-warn flex items-start gap-3 rounded-xl p-4">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="space-y-0.5">
                <p className="text-sm font-semibold">
                  Sign in or register required to book
                </p>
                <p className="text-xs opacity-90">
                  Please sign in as a patient to receive your personal OPD token.
                  {initialDeptName ? (
                    <>
                      {" "}
                      Selected department: <strong>{initialDeptName}</strong>.
                    </>
                  ) : null}
                </p>
              </div>
            </div>

            <div className="clinical-card overflow-hidden">
              <div className="grid sm:grid-cols-12">
                <div className="relative hidden flex-col justify-between border-r border-line bg-subtle p-6 sm:col-span-5 sm:flex">
                  <img
                    src="/images/portal-patient.jpg"
                    alt="Patient lounge at CarePlus Connect"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/25" />
                  <div className="relative">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur-sm">
                      <User className="h-3 w-3" />
                      Patients Only
                    </span>
                  </div>
                  <div className="relative space-y-1.5">
                    <h2 className="text-lg font-bold leading-snug text-white">
                      Book Your OPD Visit
                    </h2>
                    <p className="text-xs leading-relaxed text-white/85">
                      Choose your specialist, date, and real-time slot in under a minute.
                    </p>
                  </div>
                </div>

                <div className="p-6 sm:col-span-7">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                    Patient Account
                  </p>
                  <h1 className="mt-0.5 text-xl font-bold text-ink">
                    {authMode === "login"
                      ? "Patient Sign In"
                      : authMode === "register"
                      ? "Patient Registration"
                      : "Reset Password"}
                  </h1>

                  {authMode !== "forgot" && (
                    <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg border border-line bg-subtle p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode("login");
                          setError(null);
                          setAuthNotice(null);
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors duration-150 ${
                          authMode === "login"
                            ? "bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-line"
                            : "text-ink-muted hover:text-ink"
                        }`}
                      >
                        <Lock className="h-3.5 w-3.5" />
                        Sign In
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode("register");
                          setError(null);
                          setAuthNotice(null);
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors duration-150 ${
                          authMode === "register"
                            ? "bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-line"
                            : "text-ink-muted hover:text-ink"
                        }`}
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        Register
                      </button>
                    </div>
                  )}

                  {error && (
                    <div className="pill-err mt-4 rounded-lg px-3.5 py-2.5 text-xs font-medium">
                      {error}
                    </div>
                  )}

                  {authNotice && (
                    <div className="pill-ok mt-4 rounded-lg px-3.5 py-2.5 text-xs font-medium">
                      {authNotice}
                    </div>
                  )}

                  <form onSubmit={handlePatientAuth} className="mt-4 space-y-3.5">
                    {authMode === "register" && (
                      <>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-ink">
                            Full Name
                          </label>
                          <input
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Enter your full name"
                            className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
                          />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-ink">
                              Mobile Number
                            </label>
                            <input
                              required
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              placeholder="+91 98765 43210"
                              className="font-clinical-mono w-full rounded-lg border px-3.5 py-2.5 text-sm"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-ink">
                              Gender
                            </label>
                            <select
                              value={gender}
                              onChange={(e) => setGender(e.target.value)}
                              className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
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
                      <label className="mb-1 block text-xs font-semibold text-ink">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                        <input
                          required
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="patient@zydus.local"
                          className="w-full rounded-lg border py-2.5 pl-10 pr-3.5 text-sm"
                        />
                      </div>
                    </div>

                    {authMode !== "forgot" && (
                      <div className="space-y-2">
                        <label className="mb-1 block text-xs font-semibold text-ink">
                          Password
                        </label>
                        <div className="relative">
                          <input
                            required
                            type={showPw ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter password"
                            className="w-full rounded-lg border py-2.5 pl-3.5 pr-11 text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPw((v) => !v)}
                            aria-label={showPw ? "Hide password" : "Show password"}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink"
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
                              className="text-[11px] font-semibold text-accent hover:underline"
                            >
                              Forgot password?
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
                          <label className="mb-1 block text-xs font-semibold text-ink">
                            6-Digit Reset Code
                          </label>
                          <div className="relative">
                            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                            <input
                              required
                              value={resetCode}
                              onChange={(e) => setResetCode(e.target.value)}
                              placeholder="123456"
                              className="font-clinical-mono w-full rounded-lg border py-2.5 pl-10 pr-3.5 text-sm"
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="mb-1 block text-xs font-semibold text-ink">
                            New Password
                          </label>
                          <div className="relative">
                            <input
                              required
                              type={showNewPw ? "text" : "password"}
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              placeholder="Create strong new password"
                              className="w-full rounded-lg border py-2.5 pl-3.5 pr-11 text-sm"
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewPw((v) => !v)}
                              aria-label={showNewPw ? "Hide password" : "Show password"}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink"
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
                      className="btn-press w-full rounded-lg bg-accent py-2.5 text-sm font-semibold text-accent-fg transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50"
                    >
                      {loading ? (
                        <span className="inline-flex items-center gap-2">
                          <RefreshCw className="h-4 w-4 animate-spin" />
                          Please wait...
                        </span>
                      ) : authMode === "login" ? (
                        "Sign In & Continue"
                      ) : authMode === "register" ? (
                        "Register & Continue"
                      ) : resetStep === 1 ? (
                        "Send Reset Code"
                      ) : (
                        "Update Password"
                      )}
                    </button>

                    <div className="flex items-center justify-between pt-1 text-xs text-ink-muted">
                      {authMode === "forgot" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode("login");
                            setResetStep(1);
                            setError(null);
                            setAuthNotice(null);
                          }}
                          className="font-semibold text-accent hover:underline"
                        >
                          Back to Sign In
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
                          className="font-semibold text-accent hover:underline"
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
          <div className="animate-fade-up space-y-6">
            <div className="pill-ok flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Signed in as <strong>{user.name}</strong> ({user.email})
                </span>
              </div>
              <Link
                href="/patient/dashboard"
                className="font-semibold underline underline-offset-2"
              >
                Open Dashboard
              </Link>
            </div>

            <div>
              <span className="pill-info inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold">
                <CalendarCheck className="h-3.5 w-3.5" />
                OPD Appointment Booking
              </span>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Schedule Your Visit
              </h1>
              <p className="mt-1 text-sm text-ink-muted">
                Choose your department, specialist, date, and available time slot to receive an instant digital token.
              </p>
            </div>

            {error && (
              <div className="pill-err rounded-lg px-4 py-3 text-sm font-medium">
                {error}
              </div>
            )}

            <form
              onSubmit={handleConfirmBooking}
              className="clinical-card space-y-5 p-4 sm:space-y-6 sm:p-8"
            >
              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink">
                    <Stethoscope className="h-3.5 w-3.5 text-accent" />
                    1. Select Department
                  </label>
                  <select
                    required
                    value={deptId}
                    onChange={(e) => setDeptId(e.target.value)}
                    className="w-full rounded-lg border px-3.5 py-2.5 text-sm font-medium"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.department_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink">
                    <User className="h-3.5 w-3.5 text-accent" />
                    2. Select Specialist
                  </label>
                  <select
                    required
                    value={doctorId}
                    onChange={(e) => setDoctorId(e.target.value)}
                    className="w-full rounded-lg border px-3.5 py-2.5 text-sm font-medium"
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
                <div className="pill-info flex flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-3 text-xs">
                  <span>
                    <strong>{activeDoctor.name}</strong> ·{" "}
                    {activeDoctor.qualification} · {activeDoctor.room_number}
                  </span>
                  <span className="font-clinical-mono font-semibold">
                    Avg Consult: {activeDoctor.consultation_duration} mins
                  </span>
                </div>
              )}

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <Calendar className="h-3.5 w-3.5 text-accent" />
                  3. Choose Appointment Date
                </label>
                <input
                  type="date"
                  required
                  min={new Date().toISOString().slice(0, 10)}
                  value={apptDate}
                  onChange={(e) => setApptDate(e.target.value)}
                  className="font-clinical-mono w-full rounded-lg border px-3.5 py-2.5 text-sm font-medium sm:w-64"
                />
              </div>

              <TimeSlotPicker
                slots={slots}
                selectedSlot={selectedSlot}
                onSelect={setSelectedSlot}
                loading={slotsLoading}
                onRefresh={() => loadSlots(doctorId, apptDate)}
                label="4. Pick Available Time Slot"
              />

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  Reason for Visit (Optional)
                </label>
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g., Follow-up, BP check, routine consultation..."
                  className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !doctorId || !selectedSlot}
                className="btn-press w-full rounded-lg bg-accent py-3.5 text-sm font-semibold text-accent-fg transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50"
              >
                {loading ? (
                  <span className="inline-flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Confirming...
                  </span>
                ) : selectedSlot ? (
                  `Confirm Appointment (${format12Hour(selectedSlot)}) & Get Token`
                ) : (
                  "Select an Available Time Slot"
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
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <BookAppointmentContent />
    </Suspense>
  );
}
