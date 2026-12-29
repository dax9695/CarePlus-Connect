import { API_BASE_URL } from "./api";

const SESSION_KEY = "careplus_session_token";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone?: string;
  role: "patient" | "doctor" | "admin";
  status: string;
  patient_id?: number;
  patient_code?: string;
  doctor_id?: number;
  doctor_code?: string;
  department?: string;
  room_number?: string;
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) window.sessionStorage.setItem(SESSION_KEY, token);
    else window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

async function portalFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: { ...headers, ...(init?.headers as Record<string, string> | undefined) },
    cache: "no-store",
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      msg = err.detail || err.message || msg;
    } catch {
      // ignore
    }
    const error = new Error(msg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return res.json();
}

export const portalApi = {
  // Auth
  login: async (email: string, password: string, expectedRole: string) => {
    const res = await portalFetch<{
      session_token: string;
      user: AuthUser;
      redirect_to: string;
    }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, expected_role: expectedRole }),
    });
    setStoredToken(res.session_token);
    return res;
  },
  registerPatient: async (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    gender?: string;
    date_of_birth?: string;
    address?: string;
  }) => {
    const res = await portalFetch<{
      session_token: string;
      user: AuthUser;
      redirect_to: string;
    }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setStoredToken(res.session_token);
    return res;
  },
  logout: async () => {
    await portalFetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    setStoredToken(null);
  },
  forgotPassword: (email: string) =>
    portalFetch<{
      sent: boolean;
      email_dispatched: boolean;
      message: string;
      dev_reset_code?: string | null;
    }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  resetPassword: (payload: {
    email: string;
    reset_code: string;
    new_password: string;
  }) =>
    portalFetch<{ reset: boolean; message: string }>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  me: () => portalFetch<{ user: AuthUser }>("/api/auth/me"),

  // Patient Portal
  patientDashboard: () => portalFetch<any>("/api/patient/dashboard"),
  patientDepartments: () => portalFetch<any[]>("/api/patient/departments"),
  patientDoctors: (departmentId?: number) =>
    portalFetch<any[]>(
      departmentId
        ? `/api/patient/doctors?department_id=${departmentId}`
        : "/api/patient/doctors"
    ),
  patientSlots: (doctorId: number, apptDate: string) =>
    portalFetch<any>(
      `/api/patient/available-slots?doctor_id=${doctorId}&appointment_date=${encodeURIComponent(apptDate)}`
    ),
  bookAppointment: (payload: {
    doctor_id: number;
    appointment_date: string;
    appointment_time: string;
    reason?: string;
  }) =>
    portalFetch<any>("/api/patient/appointments", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  patientAppointments: () => portalFetch<any[]>("/api/patient/appointments"),
  cancelAppointment: (id: number) =>
    portalFetch<any>(`/api/patient/appointments/${id}`, { method: "DELETE" }),
  patientLiveQueue: () => portalFetch<any[]>("/api/patient/queue/live"),
  patientHistory: () => portalFetch<any[]>("/api/patient/history"),
  patientProfile: () => portalFetch<any>("/api/patient/profile"),
  updatePatientProfile: (payload: Record<string, unknown>) =>
    portalFetch<any>("/api/patient/profile", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  patientNotifications: () => portalFetch<any[]>("/api/patient/notifications"),
  markNotifRead: (id: number) =>
    portalFetch<any>(`/api/patient/notifications/${id}/read`, { method: "POST" }),

  // Doctor Portal
  doctorDashboard: () => portalFetch<any>("/api/doctor/dashboard"),
  doctorQueue: (params?: { status?: string; search?: string; queue_date?: string }) => {
    const sp = new URLSearchParams();
    if (params?.status) sp.set("status", params.status);
    if (params?.search) sp.set("search", params.search);
    if (params?.queue_date) sp.set("queue_date", params.queue_date);
    const qs = sp.toString();
    return portalFetch<any[]>(`/api/doctor/queue${qs ? `?${qs}` : ""}`);
  },
  callNextPatient: () =>
    portalFetch<any>("/api/doctor/queue/call-next", { method: "POST" }),
  startConsult: (apptId: number) =>
    portalFetch<any>(`/api/doctor/queue/${apptId}/start`, { method: "POST" }),
  completeConsult: (apptId: number) =>
    portalFetch<any>(`/api/doctor/queue/${apptId}/complete`, { method: "POST" }),
  skipPatient: (apptId: number) =>
    portalFetch<any>(`/api/doctor/queue/${apptId}/skip`, { method: "POST" }),
  doctorCancelAppt: (apptId: number) =>
    portalFetch<any>(`/api/doctor/queue/${apptId}/cancel`, { method: "POST" }),
  doctorPatients: () => portalFetch<any[]>("/api/doctor/patients"),
  doctorPatientDetail: (patientId: number) =>
    portalFetch<any>(`/api/doctor/patients/${patientId}`),
  saveConsultation: (payload: {
    appointment_id: number;
    symptoms: string;
    diagnosis: string;
    consultation_notes?: string;
    follow_up_date?: string;
    medicines: Array<{
      medicine_name: string;
      dosage: string;
      frequency: string;
      duration: string;
      instructions?: string;
    }>;
  }) =>
    portalFetch<any>("/api/doctor/consultations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  doctorConsultations: () => portalFetch<any[]>("/api/doctor/consultations"),
  doctorPrescriptions: () => portalFetch<any[]>("/api/doctor/prescriptions"),

  // Admin Portal
  adminOverview: () => portalFetch<any>("/api/portal-admin/overview"),
  adminPatients: () => portalFetch<any[]>("/api/portal-admin/patients"),
  adminCreatePatient: (payload: Record<string, unknown>) =>
    portalFetch<any>("/api/portal-admin/patients", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  adminDoctors: () => portalFetch<any[]>("/api/portal-admin/doctors"),
  adminCreateDoctor: (payload: Record<string, unknown>) =>
    portalFetch<any>("/api/portal-admin/doctors", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  adminDepartments: () => portalFetch<any[]>("/api/portal-admin/departments"),
  adminCreateDepartment: (payload: Record<string, unknown>) =>
    portalFetch<any>("/api/portal-admin/departments", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  adminAppointments: () => portalFetch<any[]>("/api/portal-admin/appointments"),
  adminUsers: () => portalFetch<any[]>("/api/portal-admin/users"),
  adminUpdateUser: (id: number, payload: { role?: string; status?: string }) =>
    portalFetch<any>(`/api/portal-admin/users/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  adminAuditLogs: () => portalFetch<any[]>("/api/portal-admin/audit-logs"),
};
