"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Heart } from "lucide-react";
import { AdminOperations } from "@/components/AdminOperations";
import { Header } from "@/components/Header";
import { PatientCompanion } from "@/components/PatientCompanion";
import { api, API_BASE_URL } from "@/lib/api";

export default function HomePage() {
  const [role, setRole] = useState<"patient" | "admin">("patient");
  const [apiOnline, setApiOnline] = useState<boolean>(true);
  const [totalRecords, setTotalRecords] = useState<number | undefined>(undefined);
  const [refreshSignal, setRefreshSignal] = useState<number>(0);

  const checkHealth = useCallback(async () => {
    try {
      const h = await api.health();
      setApiOnline(true);
      setTotalRecords(h.counts.opd_tokens);
    } catch {
      setApiOnline(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth, refreshSignal]);

  const triggerRefresh = useCallback(() => {
    setRefreshSignal((s) => s + 1);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Header
        role={role}
        onRoleChange={setRole}
        apiOnline={apiOnline}
        totalRecords={totalRecords}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {!apiOnline && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 shadow-sm">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-bold">
                FastAPI backend is not reachable at {API_BASE_URL}
              </p>
              <p className="mt-1 text-xs text-rose-700">
                Start the Python server with{" "}
                <code className="rounded bg-white px-1.5 py-0.5 font-mono">
                  uvicorn main:app --reload --port 8000
                </code>{" "}
                inside <code className="rounded bg-white px-1.5 py-0.5 font-mono">backend/</code>, then refresh this page.
              </p>
            </div>
          </div>
        )}

        {role === "patient" ? (
          <PatientCompanion
            refreshSignal={refreshSignal}
            onDataMutated={triggerRefresh}
          />
        ) : (
          <AdminOperations
            refreshSignal={refreshSignal}
            onDataMutated={triggerRefresh}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>
            <strong className="text-[#0F2942]">ZydusCare Flow</strong> · Prototype tailored for Zydus Hospitals, Ahmedabad (S.G. Highway Main Campus & Cancer Hospital)
          </p>
          <p className="flex items-center gap-1">
            Built with Next.js, FastAPI, SQLite, Pandas & Scikit-Learn
            <Heart className="h-3.5 w-3.5 fill-[#0D9488] text-[#0D9488]" />
          </p>
        </div>
      </footer>
    </div>
  );
}
