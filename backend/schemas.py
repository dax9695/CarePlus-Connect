"""Pydantic request and response schemas for CarePlus Connect API."""

from datetime import datetime
from typing import Any, List, Optional
from pydantic import BaseModel, Field


# --- Doctor Schemas ---
class DoctorBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    department: str = Field(..., min_length=2, max_length=80)
    room_number: str = Field(..., min_length=1, max_length=40)
    avg_consultation_mins: float = Field(..., gt=0, le=120)
    status: str = Field(default="Available", max_length=60)


class DoctorCreate(DoctorBase):
    pass


class DoctorUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    department: Optional[str] = Field(default=None, min_length=2, max_length=80)
    room_number: Optional[str] = Field(default=None, min_length=1, max_length=40)
    avg_consultation_mins: Optional[float] = Field(default=None, gt=0, le=120)
    status: Optional[str] = Field(default=None, max_length=60)


class DoctorOut(DoctorBase):
    id: int
    active_waiting_count: int = 0
    serving_token: Optional[str] = None
    delay_mins: int = 0

    class Config:
        from_attributes = True


# --- OPD Token Schemas ---
class TokenCreate(BaseModel):
    patient_name: str = Field(..., min_length=2, max_length=120)
    doctor_id: int
    appointment_time: Optional[str] = Field(default=None, max_length=20)
    priority_type: str = Field(default="Normal")  # Normal | Senior Citizen | Emergency
    token_number: Optional[str] = Field(default=None, max_length=30)
    status: str = Field(default="Waiting")


class TokenUpdate(BaseModel):
    patient_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    priority_type: Optional[str] = None
    status: Optional[str] = None
    appointment_time: Optional[str] = None


class TokenOut(BaseModel):
    id: int
    token_number: str
    patient_name: str
    doctor_id: int
    doctor_name: Optional[str] = None
    department: Optional[str] = None
    room_number: Optional[str] = None
    doctor_status: Optional[str] = None
    appointment_time: str
    priority_type: str
    status: str
    predicted_wait_mins: float
    created_at: datetime

    class Config:
        from_attributes = True


class QueueStatusOut(BaseModel):
    token: TokenOut
    doctor: DoctorOut
    current_token_serving: Optional[str] = None
    patients_ahead: int
    total_active_in_queue: int
    predicted_wait_mins: float
    progress_percent: int
    estimated_call_time: str
    queue_preview: List[TokenOut]
    ml_model_info: dict[str, Any]


class DoctorDelayRequest(BaseModel):
    delay_mins: int = Field(default=15, ge=5, le=120)
    reason: Optional[str] = Field(default="Emergency Cardiac/Clinical Intervention")


class DoctorDelayResponse(BaseModel):
    doctor: DoctorOut
    delay_added_mins: int
    total_delay_mins: int
    tokens_updated: int
    alert_message: str
    channels_dispatched: List[str]
    updated_tokens: List[TokenOut]


# --- Diagnostic Station Schemas ---
class StationBase(BaseModel):
    station_name: str = Field(..., min_length=2, max_length=100)
    floor: str = Field(..., min_length=2, max_length=60)
    current_queue_count: int = Field(default=0, ge=0, le=200)
    avg_test_mins: float = Field(..., gt=0, le=120)


class StationCreate(StationBase):
    pass


class StationUpdate(BaseModel):
    floor: Optional[str] = None
    current_queue_count: Optional[int] = Field(default=None, ge=0, le=200)
    avg_test_mins: Optional[float] = Field(default=None, gt=0, le=120)


class StationOut(StationBase):
    id: int
    estimated_wait_mins: float = 0.0
    utilization_pct: float = 0.0

    class Config:
        from_attributes = True


class RouteRequest(BaseModel):
    completed_station_names: List[str] = Field(default_factory=list)
    package_name: str = Field(default="CarePlus Gold Wellness Checkup")


class RouteRecommendation(BaseModel):
    package_name: str
    completed_stations: List[str]
    recommended_next: Optional[dict[str, Any]] = None
    ordered_remaining: List[dict[str, Any]]
    total_estimated_remaining_mins: float
    time_saved_vs_default_mins: float
    all_completed: bool


# --- Lab Report Schemas ---
class BiomarkerInput(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    value: float
    unit: str = Field(..., max_length=30)
    ref_low: float
    ref_high: float


class LabReportCreate(BaseModel):
    report_code: Optional[str] = Field(default=None, max_length=40)
    patient_name: str = Field(..., min_length=2, max_length=120)
    test_category: str = Field(..., min_length=2, max_length=80)
    biomarkers: List[BiomarkerInput]


class LabReportOut(BaseModel):
    id: int
    report_code: str
    patient_name: str
    test_category: str
    biomarkers: List[dict[str, Any]]
    created_at: datetime
    flagged_count: int = 0
    overall_status: str = "Normal"


# --- Patient Mobile Alert Schemas ---
class PatientAlertSubscribe(BaseModel):
    token_number: str = Field(..., min_length=2, max_length=30)
    mobile_number: str = Field(..., min_length=10, max_length=20)
    notify_before_mins: int = Field(default=15, ge=5, le=60)


class PatientAlertOut(BaseModel):
    token_number: str
    mobile_number: str
    notify_before_mins: int
    scheduled_alert_time: str
    status: str
    preview_message: str
    updated_at: datetime
