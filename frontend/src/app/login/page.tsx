"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  User,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { portalApi } from "@/lib/portal-api";

type RoleTab = "patient" | "doctor" | "admin";
type AuthMode = "login" | "register" | "forgot";

const ROLE_CONFIG: Record<
  RoleTab,
  {
    title: string;
    subtitle: string;
    gradient: string;
    demoEmail: string;
    demoPass: string;
    image: string;
    tagline: string;
    icon: typeof User;
  }
> = {
  patient: {
    title: "Patient Login",
    subtitle: "Book appointments, track your live token & view lab reports.",
    gradient: "from-cyan-500 to-teal-500",
    demoEmail: "patient@zydus.local",
    demoPass: "Patient@Zydus2026",
    image: "/images/portal-patient.jpg",
    tagline: "Comfort, clarity, and real-time updates from check-in to care.",
    icon: User,
  },
  doctor: {
    title: "Doctor Login",
    subtitle: "Manage today's OPD queue, patient records & prescriptions.",
    gradient: "from-rose-500 via-sky-500 to-indigo-500",
    demoEmail: "dr.sameer@zydus.local",
    demoPass: "Doctor@Zydus2026",
    image: "/images/portal-doctor.jpg",
    tagline: "A decision-centric clinical workspace built for fast, focused care.",
    icon: Stethoscope,
  },
  admin: {
    title: "Admin Login",
    subtitle: "Manage hospital staff, departments, analytics & audit logs.",
    gradient: "from-violet-500 to-fuchsia-500",
    demoEmail: "admin@zydus.local",
    demoPass: "Admin@Zydus2026",
    image: "/images/portal-admin.jpg",
    tagline: "Real-time hospital operations, PDF AI ingestion & full auditability.",
    icon: ShieldCheck,
  },
};

function getPasswordChecks(pw: string) {
  return [
    { label: "At least 8 characters", ok: pw.length >= 8 },
    { label: "1 lowercase letter (a-z)", ok: /[a-z]/.test(pw) },
    { label: "1 uppercase letter (A-Z)", ok: /[A-Z]/.test(pw) },
    { label: "1 number (0-9)", ok: /[0-9]/.test(pw) },
    { label: "1 special character (!@#$%)", ok: /[^A-Za-z0-9]/.test(pw) },
  ];
}

function LoginContent() {
  const router = useRouter();
  const params = useSearchParams();
  const initialRole = (params.get("role") as RoleTab) || "patient";

  const [role, setRole] = useState<RoleTab>(
    ["patient", "doctor", "admin"].includes(initialRole) ? initialRole : "patient"
  );
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Patient register extras
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState("Male");

  // Forgot / Reset password state
  const [resetStep, setResetStep] = useState<1 | 2>(1);
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setInfoMsg(null);
    if (role !== "patient" && mode === "register") setMode("login");
  }, [role, mode]);

  const cfg = ROLE_CONFIG[role];
  const Icon = cfg.icon;

  const activePwChecks = getPasswordChecks(mode === "forgot" ? newPassword : password);
  const allChecksPass = activePwChecks.every((c) => c.ok);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    if (mode === "register" && !allChecksPass) {
      setError("Please satisfy all 5 strong password requirements below.");
      return;
    }

    setLoading(true);
    try {
      if (mode === "register" && role === "patient") {
        const res = await portalApi.registerPatient({
          name,
          email,
          phone,
          password,
          gender,
        });
        router.push(res.redirect_to);
      } else {
        const res = await portalApi.login(email, password, role);
        router.push(res.redirect_to);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSendResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfoMsg(null);
    setDevCodeHint(null);
    try {
      const res = await portalApi.forgotPassword(email);
      setInfoMsg(res.message);
      if (res.dev_reset_code) setDevCodeHint(res.dev_reset_code);
      setResetStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset code.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!allChecksPass) {
      setError("New password must meet all 5 strong password rules.");
      return;
    }
    setLoading(true);
    try {
      const res = await portalApi.resetPassword({
        email,
        reset_code: resetCode,
        new_password: newPassword,
      });
      setInfoMsg(res.message);
      setPassword("");
      setNewPassword("");
      setResetCode("");
      setDevCodeHint(null);
      setResetStep(1);
      setMode("login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed.");
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    setEmail(cfg.demoEmail);
    setPassword(cfg.demoPass);
    setMode("login");
    setError(null);
  };

  const PasswordChecklist = () => (
    <div className="grid grid-cols-1 gap-1 rounded-xl border border-white/10 bg-[#141920] p-3 text-[11px] sm:grid-cols-2">
      {activePwChecks.map((c) => (
        <div
          key={c.label}
          className={`flex items-center gap-1.5 font-medium ${
            c.ok ? "text-emerald-400" : "text-slate-400"
          }`}
        >
          <CheckCircle2
            className={`h-3.5 w-3.5 shrink-0 ${
              c.ok ? "text-emerald-400" : "text-slate-600"
            }`}
          />
          <span>{c.label}</span>
        </div>
      ))}
    </div>
  );

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-x-hidden px-4 py-8">
      <div className="card-3d animate-fade-up grid w-full max-w-5xl overflow-hidden rounded-[2rem] lg:grid-cols-12">
        {/* LEFT: Dynamic Role-Specific Visual Showcase */}
        <div className="relative hidden min-h-[600px] overflow-hidden lg:col-span-5 lg:block">
          <img
            key={cfg.image}
            src={cfg.image}
            alt={cfg.title}
            className="animate-fade-in h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/45 to-slate-950/25" />

          <div className="absolute left-6 top-6 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-violet-500 text-white shadow-lg">
              <Activity className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold text-white drop-shadow">
              CarePlus Connect
            </span>
          </div>

          <div className="absolute inset-x-0 bottom-0 p-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur-md">
              <Icon className="h-3.5 w-3.5" />
              {role} portal
            </span>
            <h2 className="mt-3 text-2xl font-extrabold leading-snug text-white">
              {cfg.tagline}
            </h2>
            <p className="mt-2 text-xs text-slate-200/90">
              Zydus Hospitals, Ahmedabad · S.G. Highway Main Campus
            </p>
          </div>
        </div>

        {/* RIGHT: Auth Form */}
        <div className="p-5 sm:p-9 lg:col-span-7">
          {/* Compact Mobile Role Banner */}
          <div className="relative mb-5 h-32 overflow-hidden rounded-2xl sm:h-40 lg:hidden">
            <img
              key={`mob-${cfg.image}`}
              src={cfg.image}
              alt={cfg.title}
              className="animate-fade-in h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between">
              <span className="text-sm font-extrabold text-white">CarePlus Connect</span>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white backdrop-blur-sm">
                {role}
              </span>
            </div>
          </div>

          <div className="mb-5 flex items-center justify-between gap-2 sm:mb-6">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#141920] px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Home
            </Link>
            <ThemeToggle />
          </div>

          {/* 3 Role Tabs */}
          <div className="mb-6 grid grid-cols-3 gap-1.5 rounded-2xl bg-[#141920] p-1.5">
            {(["patient", "doctor", "admin"] as RoleTab[]).map((r) => {
              const RIcon = ROLE_CONFIG[r].icon;
              const active = role === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRole(r);
                    setMode("login");
                    setResetStep(1);
                  }}
                  className={`btn-press flex flex-col items-center gap-1 rounded-xl px-2 py-2.5 text-xs font-bold transition-all sm:flex-row sm:justify-center sm:gap-2 sm:text-sm ${
                    active
                      ? `bg-gradient-to-r ${ROLE_CONFIG[r].gradient} text-white shadow-sm`
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <RIcon className="h-4 w-4" />
                  <span className="capitalize">{r}</span>
                </button>
              );
            })}
          </div>

          <h1 className="text-2xl font-extrabold text-white">
            {mode === "register"
              ? "Create Patient Account"
              : mode === "forgot"
              ? "Reset Password"
              : cfg.title}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {mode === "forgot"
              ? "Enter your registered email to receive a 6-digit password reset code."
              : cfg.subtitle}
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          {infoMsg && (
            <div className="mt-4 space-y-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-sm text-emerald-200">
              <p>{infoMsg}</p>
              {devCodeHint && (
                <p className="text-xs font-bold text-amber-300">
                  Local Dev Reset Code: <span className="font-mono text-sm tracking-widest">{devCodeHint}</span>
                </p>
              )}
            </div>
          )}

          {/* FORGOT / RESET PASSWORD FLOW */}
          {mode === "forgot" ? (
            resetStep === 1 ? (
              <form onSubmit={handleSendResetCode} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Registered Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={cfg.demoEmail}
                      className="w-full rounded-xl border py-3 pl-10 pr-4 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className={`btn-press w-full rounded-xl bg-gradient-to-r ${cfg.gradient} py-3.5 text-sm font-bold text-white disabled:opacity-60`}
                >
                  {loading ? "Sending code..." : "Send 6-Digit Reset Code"}
                </button>
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="w-full text-center text-xs font-semibold text-slate-400 hover:text-white"
                >
                  ← Back to Login
                </button>
              </form>
            ) : (
              <form onSubmit={handleConfirmReset} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    6-Digit Reset Code
                  </label>
                  <div className="relative">
                    <KeyRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      required
                      maxLength={6}
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ""))}
                      placeholder="123456"
                      className="w-full rounded-xl border py-3 pl-10 pr-4 font-mono text-sm tracking-widest"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    New Strong Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      required
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 8 chars (Aa1@)"
                      className="w-full rounded-xl border py-3 pl-10 pr-11 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      aria-label={showNewPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    >
                      {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <PasswordChecklist />
                {newPassword.length > 0 && !allChecksPass && (
                  <p className="rounded-lg border border-amber-500/35 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-300">
                    ⚠ Password weak hai — missing:{" "}
                    {activePwChecks
                      .filter((c) => !c.ok)
                      .map((c) => c.label)
                      .join(", ")}
                  </p>
                )}
                {newPassword.length > 0 && allChecksPass && (
                  <p className="rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-semibold text-emerald-300">
                    ✓ Strong password! All rules verified.
                  </p>
                )}
                <button
                  type="submit"
                  disabled={loading}
                  className={`btn-press w-full rounded-xl bg-gradient-to-r ${cfg.gradient} py-3.5 text-sm font-bold text-white disabled:opacity-60`}
                >
                  {loading ? "Updating password..." : "Update Password"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetStep(1);
                    setMode("login");
                  }}
                  className="w-full text-center text-xs font-semibold text-slate-400 hover:text-white"
                >
                  ← Back to Login
                </button>
              </form>
            )
          ) : (
            /* LOGIN / REGISTER FORM */
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === "register" && role === "patient" && (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                      Full Name
                    </label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Aarav Patel"
                      className="w-full rounded-xl border px-4 py-3 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                        Phone Number
                      </label>
                      <input
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full rounded-xl border px-4 py-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                        Gender
                      </label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className="w-full rounded-xl border px-3.5 py-3 text-sm"
                      >
                        <option>Male</option>
                        <option>Female</option>
                        <option>Other</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={cfg.demoEmail}
                    className="w-full rounded-xl border py-3 pl-10 pr-4 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    required
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 chars (A-Z, a-z, 0-9, !@#)"
                    className="w-full rounded-xl border py-3 pl-10 pr-11 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {/* Live auto-verifying password rules directly below password box */}
                <div className="mt-2.5 space-y-2">
                  <PasswordChecklist />
                  {password.length > 0 && !allChecksPass && (
                    <p className="rounded-lg border border-amber-500/35 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-300">
                      ⚠ Password weak hai — missing:{" "}
                      {activePwChecks
                        .filter((c) => !c.ok)
                        .map((c) => c.label)
                        .join(", ")}
                    </p>
                  )}
                  {password.length > 0 && allChecksPass && (
                    <p className="rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-semibold text-emerald-300">
                      ✓ Strong password! All rules verified.
                    </p>
                  )}
                </div>

                {/* Forgot Password moved neatly BELOW password & rules */}
                {mode === "login" && (
                  <div className="mt-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot");
                        setResetStep(1);
                        setError(null);
                      }}
                      className="text-xs font-semibold text-cyan-300 hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className={`btn-press w-full rounded-xl bg-gradient-to-r ${cfg.gradient} py-3.5 text-sm font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60`}
              >
                {loading ? (
                  <span className="inline-flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Signing in...
                  </span>
                ) : mode === "register" ? (
                  "Register & Open Patient Portal"
                ) : (
                  `Sign in to ${role.charAt(0).toUpperCase() + role.slice(1)} Portal`
                )}
              </button>
            </form>
          )}

          {role === "patient" && mode !== "forgot" && (
            <div className="mt-4 text-center text-xs text-slate-400">
              {mode === "login" ? (
                <>
                  New patient?{" "}
                  <button
                    type="button"
                    onClick={() => setMode("register")}
                    className="font-bold text-cyan-300 hover:underline"
                  >
                    Create a free account
                  </button>
                </>
              ) : (
                <>
                  Already registered?{" "}
                  <button
                    type="button"
                    onClick={() => setMode("login")}
                    className="font-bold text-cyan-300 hover:underline"
                  >
                    Sign in
                  </button>
                </>
              )}
            </div>
          )}

          {/* Dev Demo Auto-Fill Helper */}
          <div className="mt-6 flex flex-col items-start justify-between gap-2.5 rounded-2xl border border-white/10 bg-[#141920] px-4 py-3 text-xs sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="font-bold text-slate-200">Demo {role} account</p>
              <p className="truncate text-slate-400">
                {cfg.demoEmail} · {cfg.demoPass}
              </p>
            </div>
            <button
              type="button"
              onClick={fillDemo}
              className="shrink-0 rounded-lg bg-white/10 px-3 py-1.5 font-bold text-white hover:bg-white/20"
            >
              Auto-fill
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <LoginContent />
    </Suspense>
  );
}
