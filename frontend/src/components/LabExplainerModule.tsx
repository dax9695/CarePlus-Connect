"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSearch,
  HeartPulse,
  Lightbulb,
  Lock,
  MessageCircleQuestion,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { api } from "@/lib/api";
import type { LabExplanation } from "@/lib/types";
import { useAppPreferences, type AppLanguage } from "./AppPreferences";

interface LabExplainerModuleProps {
  refreshSignal: number;
}

const LANGS: Array<{ code: AppLanguage; label: string }> = [
  { code: "en", label: "EN" },
  { code: "gu", label: "ગુજરાતી" },
  { code: "hi", label: "हिंदी" },
];

export function LabExplainerModule({ refreshSignal }: LabExplainerModuleProps) {
  const { lang, setLang } = useAppPreferences();
  const [codeInput, setCodeInput] = useState<string>("");
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const [explanation, setExplanation] = useState<LabExplanation | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchByCode = useCallback(
    async (code: string, language: AppLanguage) => {
      const clean = code.trim().toUpperCase();
      if (!clean) return;
      setLoading(true);
      setError(null);
      try {
        const exp = await api.lookupLabReport(clean, language);
        setExplanation(exp);
        setActiveCode(exp.report_code);
      } catch (err) {
        setExplanation(null);
        setActiveCode(null);
        setError(
          err instanceof Error
            ? err.message
            : "Report not found. Please check your report code."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (activeCode) {
      fetchByCode(activeCode, lang);
    }
  }, [lang, activeCode, refreshSignal, fetchByCode]);

  const badge = (status?: string) => {
    if (status === "Attention Needed") {
      return {
        cls: "pill-err",
        bar: "bg-[#9B2C2C] dark:bg-[#FC8181]",
        icon: <AlertCircle className="h-3.5 w-3.5" />,
      };
    }
    if (status === "Borderline") {
      return {
        cls: "pill-warn",
        bar: "bg-[#8C5319] dark:bg-[#F6AD55]",
        icon: <ShieldAlert className="h-3.5 w-3.5" />,
      };
    }
    return {
      cls: "pill-ok",
      bar: "bg-[#22543D] dark:bg-[#68D391]",
      icon: <CheckCircle2 className="h-3.5 w-3.5" />,
    };
  };

  const rangePercent = (val: number, low: number, high: number) => {
    const span = Math.max(high - low, 1);
    const minPlot = Math.max(0, low - span * 0.5);
    const maxPlot = high + span * 0.6;
    const pct = ((val - minPlot) / Math.max(maxPlot - minPlot, 1)) * 100;
    return Math.max(4, Math.min(96, pct));
  };

  return (
    <div className="space-y-6">
      <div className="clinical-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchByCode(codeInput, lang);
          }}
          className="flex flex-1 flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Enter Report Code (e.g., ZYD-LAB-2401)"
              className="font-clinical-mono w-full rounded-lg border py-2.5 pl-10 pr-4 text-sm font-medium uppercase placeholder:font-sans placeholder:normal-case"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !codeInput.trim()}
            className="btn-press rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50"
          >
            {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : "Lookup"}
          </button>
        </form>

        <div className="inline-flex shrink-0 rounded-lg border border-line bg-subtle p-0.5">
          {LANGS.map((l) => (
            <button
              key={l.code}
              onClick={() => setLang(l.code)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors duration-150 ${
                lang === l.code
                  ? "bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-line"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="pill-err rounded-xl px-4 py-3.5 text-sm font-medium">
          {error}
        </div>
      )}

      {!explanation && !loading && !error && (
        <div className="clinical-card px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft text-accent-soft-fg">
            <FileSearch className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-ink">
            Find Your Lab Report
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-muted">
            Enter the exact report code from your receipt or SMS to read a calm, plain-language breakdown in English, ગુજરાતી, or हिंदी.
          </p>
          <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-line bg-subtle px-3 py-1 text-xs text-ink-muted">
            <Lock className="h-3 w-3 text-accent" />
            Private lookup — only your report is retrieved.
          </p>
        </div>
      )}

      {loading && (
        <div className="clinical-card flex flex-col items-center justify-center gap-3 py-16 text-ink-muted">
          <RefreshCw className="h-5 w-5 animate-spin text-accent" />
          <p className="text-sm font-medium">
            Preparing your plain-language guide...
          </p>
        </div>
      )}

      {explanation && !loading && (
        <div className="animate-fade-up space-y-6">
          <div className="clinical-card p-6 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="pill-info font-clinical-mono rounded-md px-2.5 py-0.5 text-[11px] font-semibold">
                    {explanation.report_code}
                  </span>
                  {explanation.ai_powered && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-line bg-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                      <Sparkles className="h-3 w-3 text-accent" />
                      AI Guide
                    </span>
                  )}
                </div>
                <h2 className="mt-2 text-xl font-bold text-ink">
                  {explanation.patient_name} · {explanation.test_category}
                </h2>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  badge(explanation.overall_status).cls
                }`}
              >
                {badge(explanation.overall_status).icon}
                {explanation.overall_status}
              </span>
            </div>

            <p className="mt-4 text-[15px] leading-relaxed text-ink">
              {explanation.compassionate_summary}
            </p>

            {explanation.key_takeaways && explanation.key_takeaways.length > 0 && (
              <div className="mt-5 rounded-xl border border-line bg-subtle p-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-accent">
                  Key Takeaways
                </p>
                <ul className="space-y-2">
                  {explanation.key_takeaways.map((point, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm text-ink"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {explanation.recommended_specialist && (
              <div className="pill-info mt-4 flex items-center gap-2.5 rounded-lg px-4 py-3 text-sm">
                <Stethoscope className="h-4 w-4 shrink-0" />
                <span>
                  <strong>Recommended Consultation:</strong>{" "}
                  {explanation.recommended_specialist}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <h3 className="px-1 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Biomarker Breakdown ({explanation.biomarkers.length})
            </h3>
            {explanation.biomarkers.map((bm, i) => {
              const st = badge(bm.status);
              const posPct = rangePercent(bm.value, bm.ref_low, bm.ref_high);
              return (
                <div key={`${bm.name}-${i}`} className="clinical-card p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-base font-semibold text-ink">
                        {bm.localized_name || bm.name}
                      </p>
                      <p className="font-clinical-mono mt-0.5 text-xs text-ink-muted">
                        Reference: {bm.ref_low} – {bm.ref_high} {bm.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-clinical-mono text-xl font-semibold text-ink">
                        {bm.value}{" "}
                        <span className="text-xs font-normal text-ink-muted">
                          {bm.unit}
                        </span>
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.cls}`}
                      >
                        {st.icon}
                        {bm.status}
                      </span>
                    </div>
                  </div>

                  {/* Calm Range Indicator */}
                  <div className="relative mt-4 h-2 w-full rounded-full bg-subtle">
                    <div
                      className="absolute inset-y-0 rounded-full bg-status-ok"
                      style={{ left: "24%", right: "28%" }}
                    />
                    <div
                      className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface ${st.bar}`}
                      style={{ left: `${posPct}%` }}
                    />
                  </div>

                  <div className="mt-4 space-y-2.5 text-sm leading-relaxed text-ink-muted">
                    {bm.what_it_measures && (
                      <p>
                        <strong className="text-ink">What it measures:</strong>{" "}
                        {bm.what_it_measures}
                      </p>
                    )}
                    <p>
                      <strong className="text-ink">What your result means:</strong>{" "}
                      {bm.explanation}
                    </p>
                    {bm.possible_causes && (
                      <p className="rounded-lg border border-line bg-subtle px-3.5 py-2.5 text-xs">
                        <strong className="text-ink">Common reasons:</strong>{" "}
                        {bm.possible_causes}
                      </p>
                    )}
                    {bm.how_to_improve && (
                      <p className="pill-ok rounded-lg px-3.5 py-2.5 text-xs">
                        <strong>How to improve:</strong> {bm.how_to_improve}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {explanation.next_steps && explanation.next_steps.length > 0 && (
              <div className="clinical-card p-6">
                <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <ArrowRight className="h-4 w-4 text-accent" />
                  What To Do Next
                </h3>
                <ol className="mt-4 space-y-2.5">
                  {explanation.next_steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex gap-3 rounded-lg border border-line bg-subtle p-3.5 text-sm text-ink"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent font-clinical-mono text-xs font-semibold text-accent-fg">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {explanation.lifestyle_tips && explanation.lifestyle_tips.length > 0 && (
              <div className="clinical-card p-6">
                <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <HeartPulse className="h-4 w-4 text-accent" />
                  Diet &amp; Lifestyle Guide
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {explanation.lifestyle_tips.map((tip, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-lg border border-line bg-subtle p-3.5 text-sm text-ink"
                    >
                      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-status-warn-fg" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {explanation.when_to_seek_care &&
            explanation.when_to_seek_care.length > 0 && (
              <div className="pill-err rounded-xl p-6">
                <h3 className="flex items-center gap-2 text-sm font-bold">
                  <AlertTriangle className="h-4 w-4" />
                  When to Contact a Doctor Promptly
                </h3>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {explanation.when_to_seek_care.map((sign, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
                      <span>{sign}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

          <div className="clinical-card p-6">
            <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
              <MessageCircleQuestion className="h-4 w-4 text-accent" />
              Questions to Ask Your Specialist
            </h3>
            <ol className="mt-4 space-y-2.5">
              {explanation.smart_questions.map((q, idx) => (
                <li
                  key={idx}
                  className="flex gap-3 rounded-lg border border-line bg-subtle p-3.5 text-sm text-ink"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent font-clinical-mono text-xs font-semibold text-accent-fg">
                    {idx + 1}
                  </span>
                  <span>{q}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs text-ink-subtle">
              {explanation.disclaimer}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
