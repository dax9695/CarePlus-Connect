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

  const [tokPatient, setTokPatient] = useState("");
  const [tokMobile, setTokMobile] = useState("");
  const [tokDocId, setTokDocId] = useState("");
  const [tokPriority, setTokPriority] = useState("Normal");
  const [tokTime, setTokTime] = useState("11:30");

  const [docName, setDocName] = useState("");
  const [docDept, setDocDept] = useState("Cardiac Sciences");
  const [docRoom, setDocRoom] = useState("Block A - 208");
  const [docAvgMins, setDocAvgMins] = useState("12");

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
        `AI processed PDF -> Report ${created.report_code} (${created.biomarkers.length} biomarkers saved).`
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
      notify("ok", `Copied ${code} to clipboard.`);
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
        `Created token ${created.token_number} (~${Math.round(created.predicted_wait_mins)}m wait).`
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
      notify("ok", `Saved report ${created.report_code}.`);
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
      notify("ok", `Imported ${res.rows_imported} patient row(s).`);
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
    <div className="space-y-6">
      {toast && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium ${
            toast.type === "ok" ? "pill-ok" : "pill-err"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast.text}
        </div>
      )}

      <div className="clinical-card grid grid-cols-2 gap-1.5 p-1.5 sm:grid-cols-4">
        {PILLS.map((p) => {
          const Icon = p.icon;
          const active = activeTab === p.id;
          return (
            <button
              key={p.id}
              onClick={() => setActiveTab(p.id)}
              className={`btn-press flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2.5 text-xs font-semibold transition-colors duration-150 sm:gap-2 sm:px-3 sm:text-sm ${
                active
                  ? "bg-accent text-accent-fg"
                  : "text-ink-muted hover:bg-subtle hover:text-ink"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{p.label}</span>
            </button>
          );
        })}
      </div>

      <div key={activeTab} className="clinical-card animate-fade-up mx-auto max-w-xl p-6 sm:p-8">
        {activeTab === "token" && (
          <form onSubmit={handleAddToken} className="space-y-4">
            <h3 className="text-lg font-bold text-ink">
              Generate Patient OPD Token
            </h3>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">
                Patient Name
              </label>
              <input
                required
                value={tokPatient}
                onChange={(e) => setTokPatient(e.target.value)}
                placeholder="e.g., Priya Patel"
                className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">
                Mobile Number (optional — 15m alert)
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={12}
                value={tokMobile}
                onChange={(e) => setTokMobile(e.target.value)}
                placeholder="e.g., 9876543210"
                className="font-clinical-mono w-full rounded-lg border px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">
                Doctor
              </label>
              <select
                value={tokDocId}
                onChange={(e) => setTokDocId(e.target.value)}
                className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.department})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  Priority
                </label>
                <select
                  value={tokPriority}
                  onChange={(e) => setTokPriority(e.target.value)}
                  className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
                >
                  <option value="Normal">Normal</option>
                  <option value="Senior Citizen">Senior Citizen</option>
                  <option value="Emergency">Emergency</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  Time
                </label>
                <input
                  type="time"
                  value={tokTime}
                  onChange={(e) => setTokTime(e.target.value)}
                  className="font-clinical-mono w-full rounded-lg border px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="btn-press mt-2 w-full rounded-lg bg-accent py-3 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              {busy ? "Creating..." : "Create Live Token"}
            </button>
          </form>
        )}

        {activeTab === "doctor" && (
          <form onSubmit={handleAddDoctor} className="space-y-4">
            <h3 className="text-lg font-bold text-ink">Add New Doctor</h3>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">
                Doctor Name
              </label>
              <input
                required
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder="e.g., Dr. Kavita Rao"
                className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">
                Department
              </label>
              <select
                value={docDept}
                onChange={(e) => setDocDept(e.target.value)}
                className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  Room No.
                </label>
                <input
                  required
                  value={docRoom}
                  onChange={(e) => setDocRoom(e.target.value)}
                  className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  Avg Consult (m)
                </label>
                <input
                  required
                  type="number"
                  min={5}
                  max={60}
                  value={docAvgMins}
                  onChange={(e) => setDocAvgMins(e.target.value)}
                  className="font-clinical-mono w-full rounded-lg border px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="btn-press mt-2 w-full rounded-lg bg-accent py-3 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              {busy ? "Saving..." : "Save Doctor"}
            </button>
          </form>
        )}

        {activeTab === "lab" && (
          <div className="space-y-6">
            <div className="rounded-xl border border-dashed border-accent bg-accent-soft/50 p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-fg">
                  <FileUp className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-ink">
                        Upload Lab Report PDF
                      </h3>
                      <span className="pill-info inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold">
                        <Sparkles className="h-3 w-3" />
                        Gemini AI
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Extracts biomarker values, saves to database, and writes plain-language summaries automatically.
                    </p>
                  </div>

                  <input
                    type="text"
                    value={pdfPatientHint}
                    onChange={(e) => setPdfPatientHint(e.target.value)}
                    placeholder="Optional patient name override"
                    className="w-full rounded-lg border px-3 py-2 text-xs"
                  />

                  <label className="btn-press inline-flex cursor-pointer items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-fg transition-colors hover:bg-accent-hover">
                    {pdfUploading ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        Processing PDF...
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4" />
                        Choose PDF &amp; Convert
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
              <div className="flex-1 border-t border-line" />
              <span className="px-3 text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
                Or enter manually
              </span>
              <div className="flex-1 border-t border-line" />
            </div>

            <form onSubmit={handleAddLab} className="space-y-4">
              <h3 className="text-base font-bold text-ink">
                Add Sample Lab Report
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink">
                    Patient Name
                  </label>
                  <input
                    required
                    value={labPatient}
                    onChange={(e) => setLabPatient(e.target.value)}
                    placeholder="e.g., Jayesh Modi"
                    className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink">
                    Test Type
                  </label>
                  <select
                    value={labCategory}
                    onChange={(e) => {
                      const cat = e.target.value;
                      setLabCategory(cat);
                      setLabBiomarkers(LAB_PRESETS[cat].map((b) => ({ ...b })));
                    }}
                    className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  >
                    {Object.keys(LAB_PRESETS).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2.5 rounded-lg border border-line bg-subtle p-4">
                {labBiomarkers.map((bm, i) => (
                  <div
                    key={bm.name}
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="text-sm font-medium text-ink">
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
                        className="font-clinical-mono w-24 rounded-lg border px-3 py-1.5 text-right text-sm font-semibold"
                      />
                      <span className="font-clinical-mono w-12 text-xs text-ink-muted">
                        {bm.unit}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={busy}
                className="btn-press w-full rounded-lg bg-accent py-3 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover disabled:opacity-60"
              >
                {busy ? "Saving..." : "Save Report & Generate Summary"}
              </button>

              {reports.length > 0 && (
                <div className="mt-6 space-y-2 border-t border-line pt-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    Saved in Database ({reports.length})
                  </p>
                  <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                    {reports.map((rep) => (
                      <div
                        key={rep.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-line bg-subtle px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="font-clinical-mono truncate text-xs font-semibold text-accent">
                            {rep.report_code}
                          </p>
                          <p className="truncate text-xs text-ink-muted">
                            {rep.patient_name} · {rep.test_category}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleCopyCode(rep.report_code)}
                            title="Copy Report Code"
                            className="rounded-lg border border-line bg-surface p-1.5 text-ink-muted hover:text-ink"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteReport(rep.id)}
                            title="Delete Report"
                            className="rounded-lg p-1.5 text-ink-muted hover:bg-status-err hover:text-status-err-fg"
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
            <h3 className="text-lg font-bold text-ink">
              Bulk Upload &amp; Reset Demo Data
            </h3>
            <p className="text-sm text-ink-muted">
              Download the CSV template, add rows, and upload — or reset back to 2,000 realistic OPD records.
            </p>
            <div className="grid gap-3 pt-2">
              <a
                href={api.csvTemplateUrl()}
                download="zydus_opd_bulk_template.csv"
                className="btn-press inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface py-3 text-sm font-semibold text-ink transition-colors hover:bg-subtle"
              >
                <Download className="h-4 w-4 text-accent" />
                Download CSV Template
              </a>
              <label className="btn-press inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent py-3 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover">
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
                className="btn-press pill-err inline-flex items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold"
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
