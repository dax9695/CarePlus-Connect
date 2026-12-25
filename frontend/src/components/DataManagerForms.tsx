"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Download,
  FilePlus2,
  FileUp,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Ticket,
  Trash2,
  Upload,
  UserPlus,
} from "lucide-react";
import { api } from "@/lib/api";
import type { Doctor, LabReport } from "@/lib/types";

const DEPARTMENTS = [
  "Cardiac Sciences",
  "Neurology",
  "Gastroenterology",
  "Orthopedics",
  "Oncology",
];

const LAB_PRESETS: Record<
  string,
  Array<{ name: string; value: number; unit: string; ref_low: number; ref_high: number }>
> = {
  "Diabetic Profile": [
    { name: "HbA1c", value: 7.4, unit: "%", ref_low: 4.0, ref_high: 5.6 },
    { name: "Fasting Glucose", value: 142, unit: "mg/dL", ref_low: 70, ref_high: 100 },
  ],
  "Complete Blood Count": [
    { name: "Hemoglobin", value: 10.6, unit: "g/dL", ref_low: 12.0, ref_high: 15.5 },
    { name: "WBC Count", value: 7800, unit: "/uL", ref_low: 4000, ref_high: 11000 },
    { name: "Platelets", value: 235000, unit: "/uL", ref_low: 150000, ref_high: 450000 },
  ],
  "Lipid Profile": [
    { name: "Total Cholesterol", value: 230, unit: "mg/dL", ref_low: 125, ref_high: 200 },
    { name: "LDL Cholesterol", value: 145, unit: "mg/dL", ref_low: 0, ref_high: 100 },
    { name: "HDL Cholesterol", value: 42, unit: "mg/dL", ref_low: 40, ref_high: 60 },
  ],
};

type FormTab = "token" | "doctor" | "lab" | "bulk";

interface DataManagerFormsProps {
  refreshSignal: number;
  onDataMutated: () => void;
}

export function DataManagerForms({
  refreshSignal,
  onDataMutated,
}: DataManagerFormsProps) {
  const [activeTab, setActiveTab] = useState<FormTab>("token");
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [reports, setReports] = useState<LabReport[]>([]);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState<boolean>(false);

  // Token form
  const [tokPatient, setTokPatient] = useState("");
  const [tokMobile, setTokMobile] = useState("");
  const [tokDocId, setTokDocId] = useState("");
  const [tokPriority, setTokPriority] = useState("Normal");
  const [tokTime, setTokTime] = useState("11:30");

  // Doctor form
  const [docName, setDocName] = useState("");
  const [docDept, setDocDept] = useState("Cardiac Sciences");
  const [docRoom, setDocRoom] = useState("Block A - 208");
  const [docAvgMins, setDocAvgMins] = useState("12");

  // Lab form
  const [labPatient, setLabPatient] = useState("");
  const [labCategory, setLabCategory] = useState("Diabetic Profile");
  const [labBiomarkers, setLabBiomarkers] = useState(LAB_PRESETS["Diabetic Profile"]);
  const [pdfUploading, setPdfUploading] = useState<boolean>(false);
  const [pdfPatientHint, setPdfPatientHint] = useState<string>("");

  const notify = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const loadDoctors = useCallback(async () => {
    try {
      const [docs, reps] = await Promise.all([
        api.getDoctors(),
        api.getLabReports(),
      ]);
      setDoctors(docs);
      setReports(reps);
      if (docs.length > 0 && !tokDocId) setTokDocId(String(docs[0].id));
    } catch {
      // ignore
    }
  }, [tokDocId]);

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfUploading(true);
    try {
      const created = await api.uploadLabPdf(file, pdfPatientHint);
      setPdfPatientHint("");
      notify(
        "ok",
        `AI processed PDF -> Report ${created.report_code} (${created.biomarkers.length} biomarkers saved). Copy code to view in Patient View!`
      );
      await loadDoctors();
      onDataMutated();
    } catch (err) {
      notify(
        "err",
        err instanceof Error ? err.message : "Could not process PDF report"
      );
    } finally {
      setPdfUploading(false);
      e.target.value = "";
    }
  };

  const handleDeleteReport = async (id: number) => {
    try {
      await api.deleteLabReport(id);
      await loadDoctors();
      onDataMutated();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Delete failed");
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      notify("ok", `Copied ${code} — paste it in Patient View → Lab Reports!`);
    } catch {
      notify("ok", `Report code: ${code}`);
    }
  };

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors, refreshSignal]);

  const handleAddToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokPatient.trim() || !tokDocId) return;
    setBusy(true);
    try {
      const created = await api.createToken({
        patient_name: tokPatient.trim(),
        doctor_id: Number(tokDocId),
        priority_type: tokPriority,
        appointment_time: tokTime,
      });
      if (tokMobile.trim()) {
        await api
          .subscribePatientAlert({
            token_number: created.token_number,
            mobile_number: tokMobile.trim(),
            notify_before_mins: 15,
          })
          .catch(() => null);
      }
      setTokPatient("");
      setTokMobile("");
      notify(
        "ok",
        `Created token ${created.token_number} (~${Math.round(created.predicted_wait_mins)}m wait)${
          tokMobile.trim() ? " · 15-min SMS alert enabled!" : "."
        }`
      );
      onDataMutated();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Failed to create token");
    } finally {
      setBusy(false);
    }
  };

  const handleAddDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim()) return;
    setBusy(true);
    try {
      const created = await api.createDoctor({
        name: docName.trim(),
        department: docDept,
        room_number: docRoom.trim(),
        avg_consultation_mins: Number(docAvgMins) || 12,
      });
      setDocName("");
      notify("ok", `Added ${created.name} (${created.department}).`);
      await loadDoctors();
      onDataMutated();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Failed to add doctor");
    } finally {
      setBusy(false);
    }
  };

  const handleAddLab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!labPatient.trim()) return;
    setBusy(true);
    try {
      const created = await api.createLabReport({
        patient_name: labPatient.trim(),
        test_category: labCategory,
        biomarkers: labBiomarkers,
      });
      setLabPatient("");
      notify("ok", `Saved report ${created.report_code}. Copy code below to view in Patient → Lab Reports!`);
      await loadDoctors();
      onDataMutated();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Failed to save report");
    } finally {
      setBusy(false);
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const res = await api.uploadCsv(file);
      notify("ok", `Imported ${res.rows_imported} patient row(s)!`);
      onDataMutated();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "CSV upload failed");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const handleReset = async () => {
    setBusy(true);
    try {
      const res = await api.resetDemoData();
      notify("ok", `Reset complete — ${res.tokens.toLocaleString()} records restored.`);
      await loadDoctors();
      onDataMutated();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Reset failed");
    } finally {
      setBusy(false);
    }
  };

  const PILLS: Array<{ id: FormTab; label: string; icon: typeof Ticket }> = [
    { id: "token", label: "New Token", icon: Ticket },
    { id: "doctor", label: "New Doctor", icon: UserPlus },
    { id: "lab", label: "New Report", icon: FilePlus2 },
    { id: "bulk", label: "CSV & Reset", icon: Upload },
  ];

  return (
    <div className="space-y-5">
      {toast && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold ${
            toast.type === "ok"
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
              : "border-rose-500/40 bg-rose-500/15 text-rose-200"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast.text}
        </div>
      )}

      {/* Focus on ONE Simple Action at a Time */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#1A2029] p-1.5 ring-1 ring-[#2E3847] sm:grid-cols-4">
        {PILLS.map((p) => {
          const Icon = p.icon;
          const active = activeTab === p.id;
          return (
            <button
              key={p.id}
              onClick={() => setActiveTab(p.id)}
              className={`btn-press flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                active
                  ? p.id === "token"
                    ? "bg-gradient-to-r from-cyan-500 to-teal-500 text-white shadow-sm"
                    : p.id === "doctor"
                    ? "bg-gradient-to-r from-indigo-500 to-sky-500 text-white shadow-sm"
                    : p.id === "lab"
                    ? "bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white shadow-sm"
                    : "bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-sm"
                  : "text-slate-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" />
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Focused Spacious Form Card */}
      <div
        key={activeTab}
        className="glass-panel animate-fade-up mx-auto max-w-xl rounded-3xl p-6 sm:p-8"
      >
        {activeTab === "token" && (
          <form onSubmit={handleAddToken} className="space-y-4">
            <h3 className="text-lg font-extrabold text-white">
              Generate Patient OPD Token
            </h3>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-400">
                Patient Name
              </label>
              <input
                required
                value={tokPatient}
                onChange={(e) => setTokPatient(e.target.value)}
                placeholder="e.g., Priya Patel"
                className="w-full rounded-xl border border-[#364152] bg-[#141920] px-4 py-3 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-400">
                Mobile Number (optional — sends alert 15m before turn)
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={12}
                value={tokMobile}
                onChange={(e) => setTokMobile(e.target.value)}
                placeholder="e.g., 9876543210"
                className="w-full rounded-xl border border-[#364152] bg-[#141920] px-4 py-3 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-400">
                Doctor
              </label>
              <select
                value={tokDocId}
                onChange={(e) => setTokDocId(e.target.value)}
                className="w-full rounded-xl border border-[#364152] bg-[#141920] px-4 py-3 text-sm text-white"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.department})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-400">
                  Priority
                </label>
                <select
                  value={tokPriority}
                  onChange={(e) => setTokPriority(e.target.value)}
                  className="w-full rounded-xl border border-[#364152] bg-[#141920] px-4 py-3 text-sm text-white"
                >
                  <option value="Normal">Normal</option>
                  <option value="Senior Citizen">Senior Citizen</option>
                  <option value="Emergency">Emergency</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-400">
                  Time
                </label>
                <input
                  type="time"
                  value={tokTime}
                  onChange={(e) => setTokTime(e.target.value)}
                  className="w-full rounded-xl border border-[#364152] bg-[#141920] px-4 py-3 text-sm text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="mt-2 w-full rounded-xl bg-[#0D9488] py-3.5 text-sm font-bold text-white transition hover:bg-teal-600 disabled:opacity-60"
            >
              {busy ? "Creating..." : "Create Live Token"}
            </button>
          </form>
        )}

        {activeTab === "doctor" && (
          <form onSubmit={handleAddDoctor} className="space-y-4">
            <h3 className="text-lg font-extrabold text-white">Add New Doctor</h3>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-400">
                Doctor Name
              </label>
              <input
                required
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder="e.g., Dr. Kavita Rao"
                className="w-full rounded-xl border border-[#364152] bg-[#141920] px-4 py-3 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-400">
                Department
              </label>
              <select
                value={docDept}
                onChange={(e) => setDocDept(e.target.value)}
                className="w-full rounded-xl border border-[#364152] bg-[#141920] px-4 py-3 text-sm text-white"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-400">
                  Room No.
                </label>
                <input
                  required
                  value={docRoom}
                  onChange={(e) => setDocRoom(e.target.value)}
                  className="w-full rounded-xl border border-[#364152] bg-[#141920] px-4 py-3 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-400">
                  Avg Consult (m)
                </label>
                <input
                  required
                  type="number"
                  min={5}
                  max={60}
                  value={docAvgMins}
                  onChange={(e) => setDocAvgMins(e.target.value)}
                  className="w-full rounded-xl border border-[#364152] bg-[#141920] px-4 py-3 text-sm text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="mt-2 w-full rounded-xl bg-[#0D9488] py-3.5 text-sm font-bold text-white transition hover:bg-teal-600 disabled:opacity-60"
            >
              {busy ? "Saving..." : "Save Doctor"}
            </button>
          </form>
        )}

        {activeTab === "lab" && (
          <div className="space-y-6">
            {/* Direct PDF Upload Box (Gemini AI extracts & simplifies) */}
            <div className="rounded-2xl border-2 border-dashed border-[#14B8A6]/50 bg-[#14B8A6]/10 p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0D9488] text-white">
                  <FileUp className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-white">
                        Upload Lab Report PDF
                      </h3>
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-300">
                        <Sparkles className="h-3 w-3" />
                        Gemini AI
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-300">
                      Upload any hospital lab PDF — AI reads the values, saves it to SQLite, and writes a simple patient-friendly summary automatically.
                    </p>
                  </div>

                  <input
                    type="text"
                    value={pdfPatientHint}
                    onChange={(e) => setPdfPatientHint(e.target.value)}
                    placeholder="Optional patient name override (auto-read from PDF if blank)"
                    className="w-full rounded-xl border border-[#364152] bg-[#141920] px-3.5 py-2 text-xs text-white placeholder:text-slate-500"
                  />

                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0D9488] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-600 sm:text-sm">
                    {pdfUploading ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        AI is reading PDF & simplifying...
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4" />
                        Choose PDF & Convert with AI
                      </>
                    )}
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      disabled={pdfUploading}
                      onChange={handlePdfUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="relative flex items-center py-1">
              <div className="flex-1 border-t border-[#2E3847]" />
              <span className="px-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Or enter values manually
              </span>
              <div className="flex-1 border-t border-[#2E3847]" />
            </div>

            <form onSubmit={handleAddLab} className="space-y-4">
              <h3 className="text-lg font-extrabold text-white">
                Add Sample Lab Report
              </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-400">
                  Patient Name
                </label>
                <input
                  required
                  value={labPatient}
                  onChange={(e) => setLabPatient(e.target.value)}
                  placeholder="e.g., Jayesh Modi"
                  className="w-full rounded-xl border border-[#364152] bg-[#141920] px-4 py-3 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-400">
                  Test Type
                </label>
                <select
                  value={labCategory}
                  onChange={(e) => {
                    const cat = e.target.value;
                    setLabCategory(cat);
                    setLabBiomarkers(LAB_PRESETS[cat].map((b) => ({ ...b })));
                  }}
                  className="w-full rounded-xl border border-[#364152] bg-[#141920] px-3 py-3 text-sm text-white"
                >
                  {Object.keys(LAB_PRESETS).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2.5 rounded-2xl bg-[#141920] p-4">
              {labBiomarkers.map((bm, i) => (
                <div
                  key={bm.name}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="text-sm font-semibold text-slate-200">
                    {bm.name}
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.1"
                      value={bm.value}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setLabBiomarkers((prev) =>
                          prev.map((item, idx) =>
                            idx === i ? { ...item, value: isNaN(val) ? 0 : val } : item
                          )
                        );
                      }}
                      className="w-24 rounded-lg border border-[#364152] bg-[#1A2029] px-3 py-1.5 text-right text-sm font-bold text-white"
                    />
                    <span className="w-12 text-xs text-slate-400">{bm.unit}</span>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="mt-2 w-full rounded-xl bg-[#0D9488] py-3.5 text-sm font-bold text-white transition hover:bg-teal-600 disabled:opacity-60"
            >
              {busy ? "Saving & generating AI summary..." : "Save Report & Generate AI Summary"}
            </button>

            {/* Database-Side Saved Reports List (Admin Only) */}
            {reports.length > 0 && (
              <div className="mt-6 space-y-2 border-t border-[#2E3847] pt-5">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Saved in Database ({reports.length}) · Admin Only
                </p>
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#2E3847] bg-[#141920] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#14B8A6]">
                          {rep.report_code}
                        </p>
                        <p className="truncate text-xs text-slate-300">
                          {rep.patient_name} · {rep.test_category}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopyCode(rep.report_code)}
                          title="Copy Report Code"
                          className="rounded-lg bg-[#222A36] p-1.5 text-slate-300 hover:text-white"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteReport(rep.id)}
                          title="Delete Report"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>
          </div>
        )}

        {activeTab === "bulk" && (
          <div className="space-y-4">
            <h3 className="text-lg font-extrabold text-white">
              Bulk Upload & Reset Demo Data
            </h3>
            <p className="text-sm text-slate-400">
              Download the CSV template, add rows, and upload — or reset everything cleanly back to 2,000 realistic OPD records.
            </p>
            <div className="grid gap-3 pt-2">
              <a
                href={api.csvTemplateUrl()}
                download="zydus_opd_bulk_template.csv"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#364152] bg-[#222A36] py-3.5 text-sm font-bold text-white transition hover:border-[#14B8A6]"
              >
                <Download className="h-4 w-4 text-[#14B8A6]" />
                Download CSV Template
              </a>
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0D9488] py-3.5 text-sm font-bold text-white transition hover:bg-teal-600">
                <Upload className="h-4 w-4" />
                {busy ? "Importing..." : "Upload CSV File"}
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleCsvUpload}
                  className="hidden"
                />
              </label>
              <button
                onClick={handleReset}
                disabled={busy}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 py-3.5 text-sm font-bold text-rose-200 transition hover:bg-rose-500/25"
              >
                {busy ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <RotateCcw className="h-4 w-4" />
                )}
                Reset to 2,000 Default Records
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
