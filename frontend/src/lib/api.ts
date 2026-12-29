import type {
  AnalyticsOverview,
  DelayResponse,
  DiagnosticStation,
  Doctor,
  HealthResponse,
  LabExplanation,
  LabReport,
  OpdToken,
  PatientAlert,
  QueueStatus,
  RouteRecommendation,
} from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let token: string | null = null;
  if (typeof window !== "undefined") {
    try {
      token = window.sessionStorage.getItem("careplus_session_token");
    } catch {
      token = null;
    }
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      detail = errBody.detail || errBody.message || detail;
    } catch {
      // Ignore parse error
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  health: () => apiFetch<HealthResponse>("/api/health"),

  // Doctors
  getDoctors: (department?: string) =>
    apiFetch<Doctor[]>(
      department
        ? `/api/doctors?department=${encodeURIComponent(department)}`
        : "/api/doctors"
    ),
  createDoctor: (payload: {
    name: string;
    department: string;
    room_number: string;
    avg_consultation_mins: number;
    status?: string;
  }) =>
    apiFetch<Doctor>("/api/doctors", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteDoctor: (id: number) =>
    apiFetch<{ deleted: boolean }>(`/api/doctors/${id}`, { method: "DELETE" }),
  simulateDoctorDelay: (doctorId: number, delayMins = 15, reason?: string) =>
    apiFetch<DelayResponse>(`/api/doctors/${doctorId}/simulate-delay`, {
      method: "POST",
      body: JSON.stringify({
        delay_mins: delayMins,
        reason: reason || "Emergency Clinical Procedure",
      }),
    }),
  clearDoctorDelay: (doctorId: number) =>
    apiFetch<Doctor>(`/api/doctors/${doctorId}/clear-delay`, { method: "POST" }),

  // Tokens & Queue
  getTokens: (params?: {
    doctor_id?: number;
    status?: string;
    search?: string;
    active_only?: boolean;
    limit?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params?.doctor_id) sp.set("doctor_id", String(params.doctor_id));
    if (params?.status) sp.set("status", params.status);
    if (params?.search) sp.set("search", params.search);
    if (params?.active_only) sp.set("active_only", "true");
    if (params?.limit) sp.set("limit", String(params.limit));
    const qs = sp.toString();
    return apiFetch<OpdToken[]>(`/api/tokens${qs ? `?${qs}` : ""}`);
  },
  createToken: (payload: {
    patient_name: string;
    doctor_id: number;
    appointment_time?: string;
    priority_type: string;
    token_number?: string;
  }) =>
    apiFetch<OpdToken>("/api/tokens", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateTokenStatus: (id: number, status: string) =>
    apiFetch<OpdToken>(`/api/tokens/${id}`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    }),
  deleteToken: (id: number) =>
    apiFetch<{ deleted: boolean }>(`/api/tokens/${id}`, { method: "DELETE" }),
  getQueueByToken: (tokenNumber: string) =>
    apiFetch<QueueStatus>(
      `/api/queue/status/${encodeURIComponent(tokenNumber.trim())}`
    ),
  getQueueByDoctor: (doctorId: number) =>
    apiFetch<QueueStatus>(`/api/queue/doctor/${doctorId}`),

  // Diagnostics & Greedy Routing
  getStations: () => apiFetch<DiagnosticStation[]>("/api/stations"),
  updateStation: (
    id: number,
    payload: { current_queue_count?: number; avg_test_mins?: number }
  ) =>
    apiFetch<DiagnosticStation>(`/api/stations/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  recommendRoute: (completedStationNames: string[]) =>
    apiFetch<RouteRecommendation>("/api/diagnostics/route", {
      method: "POST",
      body: JSON.stringify({
        completed_station_names: completedStationNames,
        package_name: "CarePlus Gold Wellness Checkup",
      }),
    }),

  // Lab Reports & Multilingual Explainer
  getLabReports: () => apiFetch<LabReport[]>("/api/lab-reports"),
  createLabReport: (payload: {
    patient_name: string;
    test_category: string;
    report_code?: string;
    biomarkers: Array<{
      name: string;
      value: number;
      unit: string;
      ref_low: number;
      ref_high: number;
    }>;
  }) =>
    apiFetch<LabReport>("/api/lab-reports", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteLabReport: (id: number) =>
    apiFetch<{ deleted: boolean }>(`/api/lab-reports/${id}`, {
      method: "DELETE",
    }),
  uploadLabPdf: (file: File, patientName?: string, testCategory?: string) => {
    const fd = new FormData();
    fd.append("file", file);
    if (patientName?.trim()) fd.append("patient_name", patientName.trim());
    if (testCategory?.trim()) fd.append("test_category", testCategory.trim());
    return apiFetch<LabReport>("/api/lab-reports/upload-pdf", {
      method: "POST",
      body: fd,
    });
  },
  explainLabReport: (reportId: number, lang: "en" | "gu" | "hi") =>
    apiFetch<LabExplanation>(`/api/lab-reports/${reportId}/explain?lang=${lang}`),
  lookupLabReport: (reportCode: string, lang: "en" | "gu" | "hi") =>
    apiFetch<LabExplanation>(
      `/api/lab-reports/lookup/${encodeURIComponent(reportCode.trim().toUpperCase())}?lang=${lang}`
    ),

  // Patient 15-min SMS/WhatsApp Alerts
  getPatientAlert: (tokenNumber: string) =>
    apiFetch<PatientAlert | null>(
      `/api/alerts/${encodeURIComponent(tokenNumber.trim())}`
    ),
  subscribePatientAlert: (payload: {
    token_number: string;
    mobile_number: string;
    notify_before_mins?: number;
  }) =>
    apiFetch<PatientAlert>("/api/alerts/subscribe", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deletePatientAlert: (tokenNumber: string) =>
    apiFetch<{ deleted: boolean }>(
      `/api/alerts/${encodeURIComponent(tokenNumber.trim())}`,
      { method: "DELETE" }
    ),

  // Analytics & Admin Utilities
  getAnalytics: () => apiFetch<AnalyticsOverview>("/api/analytics/overview"),
  retrainModel: () =>
    apiFetch<{ status: string; model: Record<string, unknown> }>(
      "/api/admin/retrain-model",
      { method: "POST" }
    ),
  uploadCsv: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return apiFetch<{ status: string; rows_imported: number }>(
      "/api/admin/upload-csv",
      {
        method: "POST",
        body: fd,
      }
    );
  },
  csvTemplateUrl: () => `${API_BASE_URL}/api/admin/csv-template`,
  resetDemoData: () =>
    apiFetch<{ status: string; doctors: number; tokens: number }>(
      "/api/admin/reset-demo-data",
      { method: "POST" }
    ),
};
