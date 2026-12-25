export interface Doctor {
  id: number;
  name: string;
  department: string;
  room_number: string;
  avg_consultation_mins: number;
  status: string;
  active_waiting_count: number;
  serving_token: string | null;
  delay_mins: number;
}

export interface OpdToken {
  id: number;
  token_number: string;
  patient_name: string;
  doctor_id: number;
  doctor_name?: string | null;
  department?: string | null;
  room_number?: string | null;
  doctor_status?: string | null;
  appointment_time: string;
  priority_type: "Normal" | "Senior Citizen" | "Emergency" | string;
  status: "Waiting" | "Serving" | "Completed" | "Cancelled" | string;
  predicted_wait_mins: number;
  created_at: string;
}

export interface MLModelInfo {
  model_name: string;
  library: string;
  trained_at?: string;
  training_samples?: number;
  test_samples?: number;
  metrics: {
    r2_score: number;
    mae_mins: number;
    rmse_mins: number;
  };
  feature_importances?: Record<string, number>;
}

export interface QueueStatus {
  token: OpdToken;
  doctor: Doctor;
  current_token_serving: string | null;
  patients_ahead: number;
  total_active_in_queue: number;
  predicted_wait_mins: number;
  progress_percent: number;
  estimated_call_time: string;
  queue_preview: OpdToken[];
  ml_model_info: MLModelInfo;
}

export interface DelayResponse {
  doctor: Doctor;
  delay_added_mins: number;
  total_delay_mins: number;
  tokens_updated: number;
  alert_message: string;
  channels_dispatched: string[];
  updated_tokens: OpdToken[];
}

export interface DiagnosticStation {
  id: number;
  station_name: string;
  floor: string;
  current_queue_count: number;
  avg_test_mins: number;
  estimated_wait_mins: number;
  utilization_pct: number;
}

export interface RouteStationItem {
  id?: number;
  station_name: string;
  floor: string;
  current_queue_count: number;
  avg_test_mins: number;
  estimated_wait_mins: number;
  total_turnaround_mins: number;
  utilization_pct?: number;
  step_order: number;
  is_recommended_next: boolean;
  prep_note: string;
  wing: string;
}

export interface RouteRecommendation {
  package_name: string;
  completed_stations: string[];
  recommended_next: RouteStationItem | null;
  ordered_remaining: RouteStationItem[];
  total_estimated_remaining_mins: number;
  time_saved_vs_default_mins: number;
  all_completed: boolean;
}

export interface Biomarker {
  name: string;
  value: number;
  unit: string;
  ref_low: number;
  ref_high: number;
  status?: "Normal" | "Borderline" | "Attention Needed" | string;
  direction?: "low" | "high" | "normal" | string;
  localized_name?: string;
  explanation?: string;
  what_it_measures?: string;
  possible_causes?: string;
  how_to_improve?: string;
}

export interface LabReport {
  id: number;
  report_code: string;
  patient_name: string;
  test_category: string;
  biomarkers: Biomarker[];
  created_at: string;
  flagged_count: number;
  overall_status: "Normal" | "Borderline" | "Attention Needed" | string;
}

export interface LabExplanation {
  id: number;
  report_code: string;
  language: "en" | "gu" | "hi";
  patient_name: string;
  test_category: string;
  overall_status: string;
  compassionate_summary: string;
  key_takeaways?: string[];
  next_steps?: string[];
  lifestyle_tips?: string[];
  when_to_seek_care?: string[];
  recommended_specialist?: string;
  smart_questions: string[];
  biomarkers: Biomarker[];
  ai_powered?: boolean;
  ai_model?: string | null;
  disclaimer: string;
  created_at: string;
}

export interface AnalyticsOverview {
  kpis: {
    total_records: number;
    active_queue: number;
    avg_wait_mins: number;
    total_doctors: number;
    delayed_doctors: number;
    avg_station_utilization_pct: number;
    lab_reports_count?: number;
  };
  wait_by_department: Array<{
    department: string;
    avg_wait_mins: number;
    token_count: number;
    active_count: number;
  }>;
  peak_hour_heatmap: Array<{
    department: string;
    slots: Array<{
      hour: number;
      hour_label: string;
      avg_wait_mins: number;
      volume: number;
    }>;
  }>;
  priority_distribution: Array<{
    priority: string;
    count: number;
    avg_wait_mins: number;
  }>;
  station_utilization: DiagnosticStation[];
  ml_model: MLModelInfo;
}

export interface HealthResponse {
  status: string;
  hospital: string;
  counts: {
    doctors: number;
    opd_tokens: number;
    active_tokens: number;
    diagnostic_stations: number;
    lab_reports: number;
  };
  ml_model: MLModelInfo;
}

export interface PatientAlert {
  token_number: string;
  mobile_number: string;
  notify_before_mins: number;
  scheduled_alert_time: string;
  status: string;
  preview_message: string;
  updated_at: string;
}
