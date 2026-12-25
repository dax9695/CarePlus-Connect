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

interface LabExplainerModuleProps {
  refreshSignal: number;
}

const LANGS: Array<{ code: "en" | "gu" | "hi"; label: string }> = [
  { code: "en", label: "English" },
  { code: "gu", label: "ગુજરાતી" },
  { code: "hi", label: "हिंदी" },
];

export function LabExplainerModule({ refreshSignal }: LabExplainerModuleProps) {
  const [codeInput, setCodeInput] = useState<string>("");
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const [lang, setLang] = useState<"en" | "gu" | "hi">("en");
  const [explanation, setExplanation] = useState<LabExplanation | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchByCode = useCallback(
    async (code: string, language: "en" | "gu" | "hi") => {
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

  // Re-translate automatically when switching language on an already-fetched report
  useEffect(() => {
    if (activeCode) {
      fetchByCode(activeCode, lang);
    }
  }, [lang, activeCode, refreshSignal, fetchByCode]);

  const badge = (status?: string) => {
    if (status === "Attention Needed") {
      return {
        cls: "bg-rose-500/20 text-rose-300",
        bar: "bg-rose-500",
        icon: <AlertCircle className="h-3.5 w-3.5" />,
      };
    }
    if (status === "Borderline") {
      return {
        cls: "bg-amber-500/20 text-amber-300",
        bar: "bg-amber-400",
        icon: <ShieldAlert className="h-3.5 w-3.5" />,
      };
    }
    return {
      cls: "bg-emerald-500/20 text-emerald-300",
      bar: "bg-emerald-400",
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
    <div className="space-y-5">
      {/* Real Patient Search Bar (no database list leaked to client!) */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#2E3847] bg-[#1A2029] p-4 sm:flex-row sm:items-center">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchByCode(codeInput, lang);
          }}
          className="flex flex-1 gap-2"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Enter your Report Code (e.g., ZYD-LAB-2401)"
              className="w-full rounded-xl border border-[#364152] bg-[#141920] py-3 pl-10 pr-4 text-sm font-semibold uppercase text-white placeholder:font-normal placeholder:normal-case placeholder:text-slate-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !codeInput.trim()}
            className="btn-press rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-3 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            {loading ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              "Search"
            )}
          </button>
        </form>

        <div className="inline-flex shrink-0 rounded-xl bg-[#141920] p-1 ring-1 ring-[#2E3847]">
          {LANGS.map((l) => (
            <button
              key={l.code}
              onClick={() => setLang(l.code)}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                lang === l.code
                  ? "bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white shadow-sm"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3.5 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Calm Private Empty State */}
      {!explanation && !loading && !error && (
        <div className="rounded-3xl border border-[#2E3847] bg-[#1A2029] px-6 py-14 text-center">
          <div className="animate-float-soft mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#141920] text-[#14B8A6] ring-1 ring-[#2E3847]">
            <FileSearch className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-white">
            Find Your Lab Report
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            Enter the exact report code from your Zydus receipt or SMS to read a complete, plain-language breakdown and next-step guide in English, ગુજરાતી, or हिंदी.
          </p>
          <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#141920] px-3 py-1 text-xs text-slate-400 ring-1 ring-[#2E3847]">
            <Lock className="h-3 w-3 text-[#14B8A6]" />
            Only your own report is fetched — other patient records stay private in Hospital Admin.
          </p>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-[#2E3847] bg-[#1A2029] py-16 text-slate-400">
          <RefreshCw className="h-6 w-6 animate-spin text-[#14B8A6]" />
          <p className="text-sm font-medium">
            Preparing your detailed plain-language guide...
          </p>
        </div>
      )}

      {/* Detailed Report Guide */}
      {explanation && !loading && (
        <div className="space-y-5 animate-fade-up">
          {/* 1. Overview & Key Takeaways */}
          <div className="glass-panel rounded-3xl p-6 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-block rounded-md bg-[#0D9488]/20 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[#14B8A6]">
                    {explanation.report_code}
                  </span>
                  {explanation.ai_powered && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-bold text-indigo-300">
                      <Sparkles className="h-3 w-3" />
                      Detailed AI Guide · Gemini
                    </span>
                  )}
                </div>
                <h2 className="mt-2 text-xl font-extrabold text-white">
                  {explanation.patient_name} · {explanation.test_category}
                </h2>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                  badge(explanation.overall_status).cls
                }`}
              >
                {badge(explanation.overall_status).icon}
                {explanation.overall_status}
              </span>
            </div>

            <p className="mt-4 text-base leading-relaxed text-slate-200">
              {explanation.compassionate_summary}
            </p>

            {/* Key Takeaways */}
            {explanation.key_takeaways && explanation.key_takeaways.length > 0 && (
              <div className="mt-5 rounded-2xl bg-[#141920] p-4">
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-[#14B8A6]">
                  Key Takeaways at a Glance
                </p>
                <ul className="space-y-2">
                  {explanation.key_takeaways.map((point, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm text-slate-200"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#14B8A6]" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Recommended Specialist */}
            {explanation.recommended_specialist && (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-teal-500/30 bg-teal-500/10 px-4 py-3 text-sm text-teal-100">
                <Stethoscope className="h-4 w-4 shrink-0 text-[#14B8A6]" />
                <span>
                  <strong className="text-white">Recommended Consultation:</strong>{" "}
                  {explanation.recommended_specialist}
                </span>
              </div>
            )}
          </div>

          {/* 2. Every Biomarker Explained in Detail */}
          <div className="space-y-3">
            <h3 className="px-1 text-sm font-bold uppercase tracking-wide text-slate-400">
              Complete Breakdown of Every Result ({explanation.biomarkers.length})
            </h3>
            {explanation.biomarkers.map((bm, i) => {
              const st = badge(bm.status);
              const posPct = rangePercent(bm.value, bm.ref_low, bm.ref_high);
              return (
                <div
                  key={`${bm.name}-${i}`}
                  style={{ animationDelay: `${i * 70}ms` }}
                  className="glass-panel card-interactive animate-fade-up rounded-2xl p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-base font-extrabold text-white">
                        {bm.localized_name || bm.name}
                      </p>
                      <p className="text-xs text-slate-400">
                        Normal reference range: {bm.ref_low} – {bm.ref_high} {bm.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-xl font-extrabold text-white">
                        {bm.value}{" "}
                        <span className="text-xs font-medium text-slate-400">
                          {bm.unit}
                        </span>
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${st.cls}`}
                      >
                        {st.icon}
                        {bm.status}
                      </span>
                    </div>
                  </div>

                  {/* Visual Range Bar */}
                  <div className="relative mt-3.5 h-2.5 w-full rounded-full bg-slate-700">
                    <div
                      className="absolute inset-y-0 rounded-full bg-emerald-500/40"
                      style={{ left: "24%", right: "28%" }}
                    />
                    <div
                      className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#141920] shadow ${st.bar}`}
                      style={{ left: `${posPct}%` }}
                    />
                  </div>

                  {/* Deep Explanation Grid */}
                  <div className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-300">
                    {bm.what_it_measures && (
                      <p>
                        <strong className="text-white">What it measures:</strong>{" "}
                        {bm.what_it_measures}
                      </p>
                    )}
                    <p>
                      <strong className="text-white">What your result means:</strong>{" "}
                      {bm.explanation}
                    </p>
                    {bm.possible_causes && (
                      <p className="rounded-xl bg-[#141920] px-3.5 py-2.5 text-xs leading-relaxed text-slate-300">
                        <strong className="text-amber-300">Common possible reasons:</strong>{" "}
                        {bm.possible_causes}
                      </p>
                    )}
                    {bm.how_to_improve && (
                      <p className="rounded-xl bg-emerald-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-100">
                        <strong className="text-emerald-300">How to improve / maintain:</strong>{" "}
                        {bm.how_to_improve}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 3. What To Do Next + Diet & Lifestyle */}
          <div className="grid gap-5 md:grid-cols-2">
            {explanation.next_steps && explanation.next_steps.length > 0 && (
              <div className="rounded-2xl border border-[#2E3847] bg-[#1A2029] p-5">
                <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                  <ArrowRight className="h-4 w-4 text-[#14B8A6]" />
                  What To Do Next
                </h3>
                <ol className="mt-3.5 space-y-2.5">
                  {explanation.next_steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex gap-3 rounded-xl bg-[#141920] p-3 text-sm text-slate-200"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0D9488] text-xs font-bold text-white">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {explanation.lifestyle_tips && explanation.lifestyle_tips.length > 0 && (
              <div className="rounded-2xl border border-[#2E3847] bg-[#1A2029] p-5">
                <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                  <HeartPulse className="h-4 w-4 text-emerald-400" />
                  Daily Diet & Lifestyle Guide
                </h3>
                <ul className="mt-3.5 space-y-2.5">
                  {explanation.lifestyle_tips.map((tip, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-xl bg-[#141920] p-3 text-sm text-slate-200"
                    >
                      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* 4. When to Seek Urgent Care */}
          {explanation.when_to_seek_care &&
            explanation.when_to_seek_care.length > 0 && (
              <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-5">
                <h3 className="flex items-center gap-2 text-sm font-bold text-rose-200">
                  <AlertTriangle className="h-4 w-4 text-rose-400" />
                  When to Contact a Doctor Promptly
                </h3>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {explanation.when_to_seek_care.map((sign, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs leading-relaxed text-rose-100 sm:text-sm"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                      <span>{sign}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

          {/* 5. Smart Questions to Ask Your Doctor */}
          <div className="rounded-2xl border border-[#2E3847] bg-[#1A2029] p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <MessageCircleQuestion className="h-5 w-5 text-[#14B8A6]" />
              Smart Questions to Ask Your Zydus Specialist
            </h3>
            <ol className="mt-3.5 space-y-2.5">
              {explanation.smart_questions.map((q, idx) => (
                <li
                  key={idx}
                  className="flex gap-3 rounded-xl bg-[#141920] p-3.5 text-sm text-slate-200"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0D9488] text-xs font-bold text-white">
                    {idx + 1}
                  </span>
                  <span>{q}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs text-slate-500">
              {explanation.disclaimer}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
