"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Brain,
  CheckCircle2,
  Download,
  FilePlus2,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import type { Doctor, LabReport, OpdToken } from "@/lib/types";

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

interface DataManagerFormsProps {
  refreshSignal: number;
  onDataMutated: () => void;
}

export function DataManagerForms({
  refreshSignal,
  onDataMutated,
}: DataManagerFormsProps) {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [tokens, setTokens] = useState<OpdToken[]>([]);
  const [reports, setReports] = useState<LabReport[]>([]);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  // 1. Add Doctor form state
  const [docName, setDocName] = useState("");
  const [docDept, setDocDept] = useState("Cardiac Sciences");
  const [docRoom, setDocRoom] = useState("Block A - 208");
  const [docAvgMins, setDocAvgMins] = useState("12");

  // 2. Add Token form state
  const [tokPatient, setTokPatient] = useState("");
  const [tokDocId, setTokDocId] = useState("");
  const [tokPriority, setTokPriority] = useState("Normal");
  const [tokTime, setTokTime] = useState("11:30");

  // 3. Add Lab Report form state
  const [labPatient, setLabPatient] = useState("");
  const [labCategory, setLabCategory] = useState("Diabetic Profile");
  const [labBiomarkers, setLabBiomarkers] = useState(LAB_PRESETS["Diabetic Profile"]);

  const notify = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const loadAll = useCallback(async () => {
    try {
      const [docs, toks, reps] = await Promise.all([
        api.getDoctors(),
        api.getTokens({ active_only: true, limit: 25 }),
        api.getLabReports(),
      ]);
      setDoctors(docs);
      setTokens(toks);
      setReports(reps);
      if (docs.length > 0 && !tokDocId) {
        setTokDocId(String(docs[0].id));
      }
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Failed to load database tables");
    }
  }, [tokDocId]);

  useEffect(() => {
    loadAll();
  }, [loadAll, refreshSignal]);

  const handleAddDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim()) return;
    setBusy("doc");
    try {
      const created = await api.createDoctor({
        name: docName.trim(),
        department: docDept,
        room_number: docRoom.trim(),
        avg_consultation_mins: Number(docAvgMins) || 12,
      });
      setDocName("");
      notify("ok", `Added ${created.name} (${created.department}) to SQLite!`);
      await loadAll();
      onDataMutated();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Could not add doctor");
    } finally {
      setBusy(null);
    }
  };

  const handleAddToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokPatient.trim() || !tokDocId) return;
    setBusy("tok");
    try {
      const created = await api.createToken({
        patient_name: tokPatient.trim(),
        doctor_id: Number(tokDocId),
        priority_type: tokPriority,
        appointment_time: tokTime,
      });
      setTokPatient("");
      notify(
        "ok",
        `Generated Token ${created.token_number} for ${created.patient_name} (AI Wait: ~${Math.round(
          created.predicted_wait_mins
        )}m). Live in Patient View!`
      );
      await loadAll();
      onDataMutated();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Could not generate token");
    } finally {
      setBusy(null);
    }
  };

  const handleCategoryChange = (cat: string) => {
    setLabCategory(cat);
    setLabBiomarkers(LAB_PRESETS[cat].map((b) => ({ ...b })));
  };

  const handleBiomarkerVal = (idx: number, raw: string) => {
    const val = Number(raw);
    setLabBiomarkers((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, value: isNaN(val) ? 0 : val } : item))
    );
  };

  const handleAddLabReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!labPatient.trim()) return;
    setBusy("lab");
    try {
      const created = await api.createLabReport({
        patient_name: labPatient.trim(),
        test_category: labCategory,
        biomarkers: labBiomarkers,
      });
      setLabPatient("");
      notify(
        "ok",
        `Saved Lab Report ${created.report_code} for ${created.patient_name}. Open Multilingual Explainer to view in EN/GU/HI!`
      );
      await loadAll();
      onDataMutated();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Could not add lab report");
    } finally {
      setBusy(null);
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy("csv");
    try {
      const res = await api.uploadCsv(file);
      notify("ok", `Bulk imported ${res.rows_imported} OPD token row(s) into SQLite!`);
      await loadAll();
      onDataMutated();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "CSV upload failed");
    } finally {
      setBusy(null);
      e.target.value = "";
    }
  };

  const handleResetDemo = async () => {
    setBusy("reset");
    try {
      const res = await api.resetDemoData();
      notify(
        "ok",
        `Database reset to ${res.tokens.toLocaleString()} default records & ${res.doctors} doctors. ML model retrained!`
      );
      await loadAll();
      onDataMutated();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Reset failed");
    } finally {
      setBusy(null);
    }
  };

  const handleRetrain = async () => {
    setBusy("retrain");
    try {
      await api.retrainModel();
      notify("ok", "Scikit-Learn GradientBoostingRegressor retrained cleanly on current SQLite data!");
      onDataMutated();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Retrain failed");
    } finally {
      setBusy(null);
    }
  };

  const handleMarkTokenCompleted = async (id: number) => {
    try {
      await api.updateTokenStatus(id, "Completed");
      await loadAll();
      onDataMutated();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Status update failed");
    }
  };

  const handleDeleteToken = async (id: number) => {
    try {
      await api.deleteToken(id);
      await loadAll();
      onDataMutated();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Delete failed");
    }
  };

  const handleDeleteReport = async (id: number) => {
    try {
      await api.deleteLabReport(id);
      await loadAll();
      onDataMutated();
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Delete failed");
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Feedback Toast */}
      {toast && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold shadow-sm ${
            toast.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toast.text}
        </div>
      )}

      {/* 3 No-Code Data Entry Forms */}
      <div className="grid gap-6 xl:grid-cols-3">
        {/* Form 1: Add New Doctor */}
        <form
          onSubmit={handleAddDoctor}
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-[#0D9488]">
                <UserPlus className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#0F2942]">
                  1. Add New Doctor
                </h3>
                <p className="text-[11px] text-slate-500">
                  Persists to SQLite <code className="text-[10px]">doctors</code> table
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Doctor Name
              </label>
              <input
                required
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder="e.g., Dr. Kavita Rao"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0F2942]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Department
              </label>
              <select
                value={docDept}
                onChange={(e) => setDocDept(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F2942]"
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
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Room No.
                </label>
                <input
                  required
                  value={docRoom}
                  onChange={(e) => setDocRoom(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0F2942]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Avg Consult (m)
                </label>
                <input
                  required
                  type="number"
                  min={5}
                  max={60}
                  value={docAvgMins}
                  onChange={(e) => setDocAvgMins(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0F2942]"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy === "doc"}
            className="mt-5 w-full rounded-xl bg-[#0F2942] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#1A3E61] disabled:opacity-60"
          >
            {busy === "doc" ? "Saving..." : "+ Add Doctor to Database"}
          </button>
        </form>

        {/* Form 2: Generate New Patient OPD Token */}
        <form
          onSubmit={handleAddToken}
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#0F2942]">
                  2. Generate Patient OPD Token
                </h3>
                <p className="text-[11px] text-slate-500">
                  Auto-predicts AI wait & appears in Patient View
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Patient Name
              </label>
              <input
                required
                value={tokPatient}
                onChange={(e) => setTokPatient(e.target.value)}
                placeholder="e.g., Priya Patel"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0F2942]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Assign Specialist Doctor
              </label>
              <select
                required
                value={tokDocId}
                onChange={(e) => setTokDocId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F2942]"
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
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Priority Tier
                </label>
                <select
                  value={tokPriority}
                  onChange={(e) => setTokPriority(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F2942]"
                >
                  <option value="Normal">Normal</option>
                  <option value="Senior Citizen">Senior Citizen</option>
                  <option value="Emergency">Emergency</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Slot Time
                </label>
                <input
                  type="time"
                  value={tokTime}
                  onChange={(e) => setTokTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0F2942]"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy === "tok"}
            className="mt-5 w-full rounded-xl bg-[#0D9488] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-teal-700 disabled:opacity-60"
          >
            {busy === "tok" ? "Generating..." : "+ Issue Live OPD Token"}
          </button>
        </form>

        {/* Form 3: Add Sample Lab Report */}
        <form
          onSubmit={handleAddLabReport}
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="space-y-3.5">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <FilePlus2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#0F2942]">
                  3. Add Sample Lab Report
                </h3>
                <p className="text-[11px] text-slate-500">
                  Immediately ready in EN / ગુ / हि Explainer
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Patient Name
                </label>
                <input
                  required
                  value={labPatient}
                  onChange={(e) => setLabPatient(e.target.value)}
                  placeholder="e.g., Jayesh Modi"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0F2942]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Test Category
                </label>
                <select
                  value={labCategory}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-[#0F2942]"
                >
                  {Object.keys(LAB_PRESETS).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2 rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Biomarker Values
              </p>
              {labBiomarkers.map((bm, i) => (
                <div
                  key={bm.name}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-semibold text-[#0F2942]">
                    {bm.name}{" "}
                    <span className="font-normal text-slate-400">
                      ({bm.ref_low}-{bm.ref_high})
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step="0.1"
                      value={bm.value}
                      onChange={(e) => handleBiomarkerVal(i, e.target.value)}
                      className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right text-xs font-bold text-[#0F2942]"
                    />
                    <span className="w-10 text-[10px] text-slate-500">
                      {bm.unit}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={busy === "lab"}
            className="mt-5 w-full rounded-xl bg-[#0F2942] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#1A3E61] disabled:opacity-60"
          >
            {busy === "lab" ? "Saving..." : "+ Save Lab Report"}
          </button>
        </form>
      </div>

      {/* Form 4: Bulk CSV Upload, Retrain ML & One-Click Reset */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-base font-bold text-[#0F2942]">
              4. Bulk CSV Import, ML Retrain & Demo Reset
            </h3>
            <p className="text-xs text-slate-500">
              Bulk-upload synthetic patient tokens via CSV or restore the default 2,000 Ahmedabad OPD records cleanly.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={api.csvTemplateUrl()}
              download="zydus_opd_bulk_template.csv"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-bold text-[#0F2942] transition hover:bg-slate-100"
            >
              <Download className="h-4 w-4 text-[#0D9488]" />
              CSV Template
            </a>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0D9488] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-teal-700">
              <Upload className="h-4 w-4" />
              {busy === "csv" ? "Importing..." : "Upload CSV"}
              <input
                type="file"
                accept=".csv"
                onChange={handleCsvUpload}
                className="hidden"
              />
            </label>

            <button
              onClick={handleRetrain}
              disabled={busy === "retrain"}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-bold text-[#0D9488] transition hover:bg-teal-100"
            >
              <Brain className="h-4 w-4" />
              {busy === "retrain" ? "Training..." : "Retrain ML"}
            </button>

            <button
              onClick={handleResetDemo}
              disabled={busy === "reset"}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
            >
              {busy === "reset" ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <RotateCcw className="h-4 w-4" />
              )}
              Reset to Default 2,000 Records
            </button>
          </div>
        </div>
      </div>

      {/* Live SQLite Records Preview Tables */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Active Tokens */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F2942]">
              Recent Active OPD Tokens ({tokens.length})
            </h3>
            <button
              onClick={loadAll}
              className="text-xs font-semibold text-[#0D9488] hover:underline"
            >
              Refresh
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Token</th>
                  <th className="py-2 pr-3 font-semibold">Patient</th>
                  <th className="py-2 pr-3 font-semibold">Doctor</th>
                  <th className="py-2 pr-3 font-semibold">Priority</th>
                  <th className="py-2 pr-3 font-semibold">AI Wait</th>
                  <th className="py-2 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tokens.slice(0, 12).map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-extrabold text-[#0F2942]">
                      {t.token_number}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{t.patient_name}</td>
                    <td className="py-2.5 pr-3 text-slate-500">{t.doctor_name}</td>
                    <td className="py-2.5 pr-3">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                        {t.priority_type}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-[#0D9488]">
                      {Math.round(t.predicted_wait_mins)}m
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex gap-1">
                        <button
                          onClick={() => handleMarkTokenCompleted(t.id)}
                          title="Mark Completed"
                          className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteToken(t.id)}
                          title="Delete Token"
                          className="rounded-lg bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Lab Reports Table */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <h3 className="mb-3 text-sm font-bold text-[#0F2942]">
            Saved Lab Reports ({reports.length})
          </h3>
          <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-[#0F2942]">
                    {rep.report_code} · {rep.patient_name}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {rep.test_category} · {rep.overall_status}
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteReport(rep.id)}
                  title="Delete Report"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
