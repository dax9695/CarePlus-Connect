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
import { useAppPreferences } from "@/components/AppPreferences";
import { LanguageSelector } from "@/components/LanguageSelector";
import { ThemeToggle } from "@/components/ThemeToggle";
import { portalApi } from "@/lib/portal-api";

type RoleTab = "patient" | "doctor" | "admin";
type AuthMode = "login" | "register" | "forgot";

const ROLE_CONFIG: Record<
  RoleTab,
  {
    title: string;
    subtitle: string;
    demoEmail: string;
    demoPass: string;
    image: string;
    tagline: string;
    icon: typeof User;
  }
> = {
  patient: {
    title: "Patient Sign In",
    subtitle: "Book appointments, track your live token & read lab reports.",
    demoEmail: "patient@zydus.local",
    demoPass: "Patient@Zydus2026",
    image: "/images/portal-patient.jpg",
    tagline: "Comfort, clarity, and real-time updates from check-in to care.",
    icon: User,
  },
  doctor: {
    title: "Clinician Sign In",
    subtitle: "Manage today's OPD queue, patient records & prescriptions.",
    demoEmail: "dr.sameer@zydus.local",
    demoPass: "Doctor@Zydus2026",
    image: "/images/portal-doctor.jpg",
    tagline: "A focused clinical workspace built for calm, decisive care.",
    icon: Stethoscope,
  },
  admin: {
    title: "Admin & DB Sign In",
    subtitle: "Manage hospital staff, departments, analytics & audit logs.",
    demoEmail: "admin@zydus.local",
    demoPass: "Admin@Zydus2026",
    image: "/images/portal-admin.jpg",
    tagline: "Real-time hospital operations, PDF AI ingestion & auditability.",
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
  const { t } = useAppPreferences();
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

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState("Male");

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
      setError("Please satisfy all 5 password requirements below.");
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
    <div className="grid grid-cols-1 gap-1.5 rounded-lg border border-line bg-subtle p-3 text-[11px] sm:grid-cols-2">
      {activePwChecks.map((c) => (
        <div
          key={c.label}
          className={`flex items-center gap-1.5 font-medium ${
            c.ok ? "text-status-ok-fg" : "text-ink-muted"
          }`}
        >
          <CheckCircle2
            className={`h-3.5 w-3.5 shrink-0 ${
              c.ok ? "text-status-ok-fg" : "text-ink-subtle"
            }`}
          />
          <span>{c.label}</span>
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-canvas px-3.5 py-6 sm:px-4 sm:py-10">
      <div className="clinical-card animate-fade-up grid w-full max-w-5xl overflow-hidden lg:grid-cols-12">
        {/* Visual Side Panel */}
        <div className="relative hidden min-h-[600px] overflow-hidden border-r border-line bg-subtle lg:col-span-5 lg:block">
          <img
            key={cfg.image}
            src={cfg.image}
            alt={cfg.title}
            className="animate-fade-in h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/20" />

          <div className="absolute left-6 top-6 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-fg">
              <Activity className="h-4 w-4" strokeWidth={2.25} />
            </div>
            <span className="text-sm font-bold text-white">
              CarePlus Connect
            </span>
          </div>

          <div className="absolute inset-x-0 bottom-0 p-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white backdrop-blur-sm">
              <Icon className="h-3.5 w-3.5" />
              {role} portal
            </span>
            <h2 className="mt-3 text-xl font-bold leading-snug text-white">
              {cfg.tagline}
            </h2>
            <p className="mt-2 text-xs text-white/80">
              CarePlus Hospital · Ring Road Main Campus, Ahmedabad
            </p>
          </div>
        </div>

        {/* Auth Form Panel */}
        <div className="p-5 sm:p-10 lg:col-span-7">
          {/* Compact Mobile Brand Banner */}
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-line bg-sidebar-bg px-4 py-3 text-white lg:hidden">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#68D3B8] text-[#0B2B2D]">
                <Activity className="h-4 w-4" strokeWidth={2.35} />
              </div>
              <div className="leading-tight">
                <p className="text-sm font-bold text-white">CarePlus Connect</p>
                <p className="text-[10px] text-sidebar-muted">CarePlus Hospital · Ahmedabad</p>
              </div>
            </div>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#78DEC5]">
              {role}
            </span>
          </div>

          <div className="mb-5 flex items-center justify-between gap-2 sm:mb-6">
            <Link
              href="/"
              className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-line bg-subtle px-3 py-1.5 text-xs font-semibold text-ink-muted transition-colors duration-150 hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t.nav.home}
            </Link>
            <div className="flex items-center gap-2">
              <LanguageSelector compact />
              <ThemeToggle />
            </div>
          </div>

          {/* Role Switcher Tabs */}
          <div className="mb-6 grid grid-cols-3 gap-1 rounded-lg border border-line-strong bg-subtle p-1">
            {(["patient", "doctor", "admin"] as RoleTab[]).map((r) => {
              const RIcon = ROLE_CONFIG[r].icon;
              const active = role === r;
              const roleLabel = r === "patient" ? t.auth.patient : r === "doctor" ? t.auth.doctor : t.auth.admin;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRole(r);
                    setMode("login");
                    setResetStep(1);
                  }}
                  className={`btn-press flex items-center justify-center gap-1.5 rounded-md px-2 py-2 text-xs font-semibold transition-colors duration-150 sm:text-sm ${
                    active
                      ? "bg-accent text-accent-fg shadow-sm"
                      : "text-ink-muted hover:bg-surface-hover hover:text-ink"
                  }`}
                >
                  <RIcon className="h-3.5 w-3.5" />
                  <span>{roleLabel}</span>
                </button>
              );
            })}
          </div>

          <h1 className="text-2xl font-bold text-ink">
            {mode === "register"
              ? t.auth.registerTitle
              : mode === "forgot"
              ? t.auth.forgotTitle
              : role === "patient"
              ? t.auth.patientTitle
              : role === "doctor"
              ? t.auth.doctorTitle
              : t.auth.adminTitle}
          </h1>
          <p className="mt-1.5 text-sm font-normal leading-relaxed text-ink-muted">
            {mode === "forgot"
              ? t.auth.forgotSub
              : role === "patient"
              ? t.auth.patientSub
              : role === "doctor"
              ? t.auth.doctorSub
              : t.auth.adminSub}
          </p>

          {error && (
            <div className="pill-err mt-4 rounded-lg px-4 py-3 text-sm font-medium">
              {error}
            </div>
          )}

          {infoMsg && (
            <div className="pill-ok mt-4 space-y-1 rounded-lg px-4 py-3 text-sm font-medium">
              <p>{infoMsg}</p>
              {devCodeHint && (
                <p className="text-xs">
                  Local Dev Reset Code:{" "}
                  <span className="font-clinical-mono font-semibold tracking-widest">
                    {devCodeHint}
                  </span>
                </p>
              )}
            </div>
          )}

          {mode === "forgot" ? (
            resetStep === 1 ? (
              <form onSubmit={handleSendResetCode} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink">
                    Registered Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={cfg.demoEmail}
                      className="w-full rounded-lg border py-2.5 pl-10 pr-4 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-press w-full rounded-lg bg-accent py-3 text-sm font-semibold text-accent-fg transition-colors duration-150 hover:bg-accent-hover disabled:opacity-60"
                >
                  {loading ? "Sending code..." : "Send 6-Digit Reset Code"}
                </button>
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="w-full text-center text-xs font-semibold text-ink-muted hover:text-ink"
                >
                  ← Back to Sign In
                </button>
              </form>
            ) : (
              <form onSubmit={handleConfirmReset} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink">
                    6-Digit Reset Code
                  </label>
                  <div className="relative">
                    <KeyRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                    <input
                      required
                      maxLength={6}
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ""))}
                      placeholder="123456"
                      className="font-clinical-mono w-full rounded-lg border py-2.5 pl-10 pr-4 text-sm tracking-widest"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink">
                    New Strong Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                    <input
                      required
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 8 chars (Aa1@)"
                      className="w-full rounded-lg border py-2.5 pl-10 pr-11 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      aria-label={showNewPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink"
                    >
                      {showNewPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
                <PasswordChecklist />
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-press w-full rounded-lg bg-accent py-3 text-sm font-semibold text-accent-fg transition-colors duration-150 hover:bg-accent-hover disabled:opacity-60"
                >
                  {loading ? "Updating password..." : "Update Password"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetStep(1);
                    setMode("login");
                  }}
                  className="w-full text-center text-xs font-semibold text-ink-muted hover:text-ink"
                >
                  ← Back to Sign In
                </button>
              </form>
            )
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === "register" && role === "patient" && (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-ink">
                      Full Name
                    </label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Aarav Patel"
                      className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-ink">
                        Phone Number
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
                      <label className="mb-1.5 block text-xs font-semibold text-ink">
                        Gender
                      </label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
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
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  {t.auth.email}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={cfg.demoEmail}
                    className="w-full rounded-lg border py-2.5 pl-10 pr-4 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  {t.auth.password}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                  <input
                    required
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-lg border py-2.5 pl-10 pr-11 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {mode === "register" && (
                  <div className="mt-2.5 space-y-2">
                    <PasswordChecklist />
                    {password.length > 0 && !allChecksPass && (
                      <p className="pill-warn rounded-lg px-3 py-1.5 text-[11px] font-medium">
                        Missing:{" "}
                        {activePwChecks
                          .filter((c) => !c.ok)
                          .map((c) => c.label)
                          .join(", ")}
                      </p>
                    )}
                  </div>
                )}

                {mode === "login" && (
                  <div className="mt-2 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot");
                        setResetStep(1);
                        setError(null);
                      }}
                      className="text-xs font-semibold text-accent hover:underline"
                    >
                      {t.auth.forgotLink}
                    </button>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-press w-full rounded-lg bg-accent py-3 text-sm font-semibold text-accent-fg transition-colors duration-150 hover:bg-accent-hover disabled:opacity-60"
              >
                {loading ? (
                  <span className="inline-flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    {t.auth.signingIn}
                  </span>
                ) : mode === "register" ? (
                  t.auth.createFreeAccount
                ) : (
                  t.nav.signIn
                )}
              </button>
            </form>
          )}

          {role === "patient" && mode !== "forgot" && (
            <div className="mt-5 text-center text-xs text-ink-muted">
              {mode === "login" ? (
                <>
                  New patient?{" "}
                  <button
                    type="button"
                    onClick={() => setMode("register")}
                    className="font-semibold text-accent hover:underline"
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
                    className="font-semibold text-accent hover:underline"
                  >
                    Sign in
                  </button>
                </>
              )}
            </div>
          )}

          <div className="mt-6 flex flex-col items-stretch justify-between gap-3 rounded-lg border border-line bg-subtle px-4 py-3 text-xs sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="font-semibold text-ink">{t.auth.demoCreds}</p>
              <p className="font-clinical-mono break-all text-ink-muted sm:truncate">
                {cfg.demoEmail} · {cfg.demoPass}
              </p>
            </div>
            <button
              type="button"
              onClick={fillDemo}
              className="btn-press w-full shrink-0 rounded-lg border border-line-strong bg-surface px-3 py-2 font-semibold text-ink transition-colors duration-150 hover:bg-surface-hover sm:w-auto sm:py-1.5"
            >
              {t.auth.autoFill}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <LoginContent />
    </Suspense>
  );
}
