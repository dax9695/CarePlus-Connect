"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Languages,
  MessageCircleQuestion,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { api } from "@/lib/api";
import type { LabExplanation, LabReport } from "@/lib/types";

interface LabExplainerModuleProps {
  refreshSignal: number;
}

const LANG_OPTIONS: Array<{ code: "en" | "gu" | "hi"; label: string; native: string }> = [
  { code: "en", label: "English", native: "English" },
  { code: "gu", label: "Gujarati", native: "ગુજરાતી" },
  { code: "hi", label: "Hindi", native: "हिंदी" },
];

export function LabExplainerModule({ refreshSignal }: LabExplainerModuleProps) {
  const [reports, setReports] = useState<LabReport[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [lang, setLang] = useState<"en" | "gu" | "hi">("en");
  const [explanation, setExplanation] = useState<LabExplanation | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    try {
      const list = await api.getLabReports();
      setReports(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      } else if (selectedId && !list.some((r) => r.id === selectedId)) {
        setSelectedId(list[0]?.id ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load lab reports");
    }
  }, [selectedId]);

  const loadExplanation = useCallback(
    async (reportId: number, language: "en" | "gu" | "hi") => {
      setLoading(true);
      setError(null);
      try {
        const exp = await api.explainLabReport(reportId, language);
        setExplanation(exp);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to explain report");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadReports();
  }, [loadReports, refreshSignal]);

  useEffect(() => {
    if (selectedId) {
      loadExplanation(selectedId, lang);
    }
  }, [selectedId, lang, loadExplanation, refreshSignal]);

  const statusBadge = (status?: string) => {
    if (status === "Attention Needed") {
      return {
        cls: "bg-rose-100 text-rose-800 ring-rose-600/20",
        icon: <AlertCircle className="h-3.5 w-3.5" />,
      };
    }
    if (status === "Borderline") {
      return {
        cls: "bg-amber-100 text-amber-800 ring-amber-600/20",
        icon: <ShieldAlert className="h-3.5 w-3.5" />,
      };
    }
    return {
      cls: "bg-emerald-100 text-emerald-800 ring-emerald-600/20",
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
      {/* Selector & Language Toggle */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#0F2942]">
              <Languages className="h-5 w-5 text-[#0D9488]" />
              Multilingual Lab Report Explainer
            </h2>
            <p className="text-xs text-slate-500">
              Reads directly from SQLite <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">lab_reports</code> — add new reports in Admin View to see them here immediately.
            </p>
          </div>

          {/* Language Toggle */}
          <div
            role="group"
            aria-label="Language Selector"
            className="inline-flex rounded-xl bg-slate-100 p-1"
          >
            {LANG_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                onClick={() => setLang(opt.code)}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition sm:text-sm ${
                  lang === opt.code
                    ? "bg-[#0D9488] text-white shadow-sm"
                    : "text-slate-600 hover:text-[#0F2942]"
                }`}
              >
                {opt.native}
              </button>
            ))}
          </div>
        </div>

        {/* Report Selector Pills */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {reports.map((rep) => {
            const isSelected = rep.id === selectedId;
            const badge = statusBadge(rep.overall_status);
            return (
              <button
                key={rep.id}
                onClick={() => setSelectedId(rep.id)}
                className={`flex items-start justify-between gap-2 rounded-xl border p-3.5 text-left transition ${
                  isSelected
                    ? "border-[#0D9488] bg-teal-50/70 ring-1 ring-[#0D9488]"
                    : "border-slate-200 bg-slate-50/60 hover:border-slate-300"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5 shrink-0 text-[#0D9488]" />
                    <span className="truncate text-xs font-extrabold text-[#0F2942]">
                      {rep.report_code}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm font-bold text-[#0F2942]">
                    {rep.patient_name}
                  </p>
                  <p className="text-xs text-slate-500">{rep.test_category}</p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset ${badge.cls}`}
                >
                  {rep.overall_status}
                </span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {error}
          </div>
        )}
      </div>

      {/* Explanation Body */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-slate-500">
          <RefreshCw className="mr-2 h-5 w-5 animate-spin text-[#0D9488]" />
          Translating report biomarkers...
        </div>
      ) : (
        explanation && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left: Compassionate Summary + Biomarker Breakdown */}
            <div className="space-y-5 lg:col-span-8">
              {/* Compassionate Summary Banner */}
              <div className="rounded-2xl border border-teal-200 bg-gradient-to-br from-[#0F2942] to-[#163B5D] p-6 text-white shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-200">
                    <Sparkles className="h-3.5 w-3.5" />
                    Plain-Language Patient Summary
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                      explanation.overall_status === "Attention Needed"
                        ? "bg-rose-500 text-white"
                        : explanation.overall_status === "Borderline"
                        ? "bg-amber-400 text-[#0F2942]"
                        : "bg-emerald-400 text-[#0F2942]"
                    }`}
                  >
                    {explanation.overall_status}
                  </span>
                </div>
                <p className="mt-3 text-base leading-relaxed text-slate-100 sm:text-lg">
                  {explanation.compassionate_summary}
                </p>
                <p className="mt-3 text-xs text-slate-300">
                  {explanation.disclaimer}
                </p>
              </div>

              {/* Biomarkers List */}
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-base font-bold text-[#0F2942]">
                  Biomarker Details — {explanation.test_category}
                </h3>

                {explanation.biomarkers.map((bm, i) => {
                  const badge = statusBadge(bm.status);
                  const posPct = rangePercent(bm.value, bm.ref_low, bm.ref_high);
                  const barColor =
                    bm.status === "Attention Needed"
                      ? "bg-rose-500"
                      : bm.status === "Borderline"
                      ? "bg-amber-500"
                      : "bg-emerald-500";
                  return (
                    <div
                      key={`${bm.name}-${i}`}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-[#0F2942]">
                            {bm.localized_name || bm.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            Ref range: {bm.ref_low} – {bm.ref_high} {bm.unit}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-lg font-extrabold text-[#0F2942]">
                            {bm.value}{" "}
                            <span className="text-xs font-medium text-slate-500">
                              {bm.unit}
                            </span>
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${badge.cls}`}
                          >
                            {badge.icon}
                            {bm.status}
                          </span>
                        </div>
                      </div>

                      {/* Visual Range Bar */}
                      <div className="relative mt-3 h-2.5 w-full rounded-full bg-slate-200">
                        <div
                          className="absolute inset-y-0 rounded-full bg-emerald-200"
                          style={{ left: "24%", right: "28%" }}
                        />
                        <div
                          className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ${barColor}`}
                          style={{ left: `${posPct}%` }}
                        />
                      </div>

                      <p className="mt-3 text-sm leading-relaxed text-slate-700">
                        {bm.explanation}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: 3 Smart Questions to Ask Zydus Specialist */}
            <div className="space-y-4 lg:col-span-4">
              <div className="rounded-2xl border border-teal-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-[#0D9488]">
                    <MessageCircleQuestion className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0F2942]">
                      3 Smart Questions to Ask Your Zydus Specialist
                    </h3>
                    <p className="text-xs text-slate-500">
                      Carry these into your OPD consultation
                    </p>
                  </div>
                </div>

                <ol className="mt-4 space-y-3">
                  {explanation.smart_questions.map((q, idx) => (
                    <li
                      key={idx}
                      className="flex gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-sm leading-relaxed text-[#0F2942]"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0D9488] text-xs font-bold text-white">
                        {idx + 1}
                      </span>
                      <span>{q}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
}
