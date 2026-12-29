"""FastAPI backend for CarePlus Connect: Smart OPD Queue & Patient Journey Companion."""

from __future__ import annotations

import csv
import io
import json
import logging
import os
import re
import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

import pandas as pd
from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from sqlalchemy import desc
from sqlalchemy.orm import Session, joinedload

from ai_summarizer import extract_and_summarize_pdf, generate_ai_lab_summary
from auth import IS_PRODUCTION, SESSION_COOKIE_NAME, require_roles
from database import Base, DB_DIALECT, SessionLocal, engine, get_db
from lab_explainer import enrich_biomarkers, generate_explanation
from migrations import apply_safe_migrations, ensure_portal_seed_data
from models import (
    DiagnosticStation,
    Doctor,
    LabReport,
    LabReportSummaryCache,
    OpdToken,
    PasswordResetToken,
    PatientAlert,
    UserSession,
    utc_now,
)
from portal_routes import portal_router
from router_logic import (
    compute_greedy_route,
    compute_station_utilization,
    compute_station_wait,
)
from schemas import (
    DoctorCreate,
    DoctorDelayRequest,
    DoctorDelayResponse,
    DoctorOut,
    DoctorUpdate,
    LabReportCreate,
    LabReportOut,
    PatientAlertOut,
    PatientAlertSubscribe,
    QueueStatusOut,
    RouteRecommendation,
    RouteRequest,
    StationCreate,
    StationOut,
    StationUpdate,
    TokenCreate,
    TokenOut,
    TokenUpdate,
)
from seed_database import seed_database
from wait_time_model import (
    get_model_info,
    parse_delay_from_status,
    parse_hour,
    predict_wait_time,
    train_wait_time_model,
)

app = FastAPI(
    title="CarePlus Connect API",
    description=(
        "Smart OPD Queue, ML Wait-Time Predictor, Dynamic Diagnostic Router, "
        "Multilingual Lab Explainer & Hospital Operations API for CarePlus Hospital, Ahmedabad."
    ),
    version="1.0.0",
    docs_url=None if IS_PRODUCTION else "/docs",
    redoc_url=None if IS_PRODUCTION else "/redoc",
    openapi_url=None if IS_PRODUCTION else "/openapi.json",
)

_env_origins = [
    o.strip()
    for o in os.environ.get("ALLOWED_ORIGINS", "").split(",")
    if o.strip()
]

_ALLOWED_ORIGINS = [
    "https://careplus-frontend.onrender.com",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    *_env_origins,
]
_ALLOWED_ORIGINS_SET = {o.rstrip("/") for o in _ALLOWED_ORIGINS}

app.add_middleware(
    CORSMiddleware,
    allow_origins=_ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

_PUBLIC_RATE_BUCKETS: Dict[str, deque[float]] = defaultdict(deque)
_PUBLIC_RATE_LOCK = threading.Lock()
_logger = logging.getLogger("careplus.security")


def _sanitize_csv_text(value: str, max_len: int = 120) -> str:
    """Prevent CSV/Excel formula injection (CWE-1236) and cap field length."""
    cleaned = (value or "").strip()[:max_len]
    if cleaned and cleaned[0] in ("=", "+", "-", "@", "\t", "\r"):
        cleaned = "'" + cleaned
    return cleaned


def _public_rate_limit(key: str, max_requests: int, window_seconds: int) -> None:
    now = time.monotonic()
    cutoff = now - window_seconds
    with _PUBLIC_RATE_LOCK:
        # Prevent unbounded memory growth from spoofed IPs or high-cardinality keys
        if len(_PUBLIC_RATE_BUCKETS) > 5000:
            stale_keys = [
                k for k, q in _PUBLIC_RATE_BUCKETS.items() if not q or q[-1] < cutoff
            ]
            for k in stale_keys:
                _PUBLIC_RATE_BUCKETS.pop(k, None)
        bucket = _PUBLIC_RATE_BUCKETS[key]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= max_requests:
            raise HTTPException(
                status_code=429,
                detail="Too many requests. Please wait a moment and try again.",
            )
        bucket.append(now)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Never leak Python stack traces, SQL errors, or file paths to clients."""
    _logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Please try again later."},
    )


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    # Global request body size cap (12 MB max) to prevent memory-exhaustion DoS
    content_length = request.headers.get("content-length")
    if content_length and content_length.isdigit() and int(content_length) > 12 * 1024 * 1024:
        return JSONResponse(
            status_code=413,
            content={"detail": "Request payload is too large."},
        )

    # Global per-IP API rate limit (excludes health probe)
    if request.url.path.startswith("/api/") and request.url.path != "/api/health":
        ip = request.headers.get("x-forwarded-for", "").split(",")[0].strip() or (
            request.client.host if request.client else "unknown"
        )
        try:
            _public_rate_limit(f"global:{ip}", max_requests=150, window_seconds=60)
        except HTTPException as exc:
            return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})

    # CSRF Origin check on cookie-authenticated state-changing requests
    if request.method in ("POST", "PUT", "DELETE", "PATCH"):
        origin = request.headers.get("origin", "").rstrip("/")
        has_cookie = SESSION_COOKIE_NAME in request.cookies
        has_bearer = request.headers.get("authorization", "").lower().startswith("bearer ")
        if origin and has_cookie and not has_bearer and origin not in _ALLOWED_ORIGINS_SET:
            return JSONResponse(
                status_code=403,
                content={"detail": "Cross-site request blocked."},
            )

    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("X-Permitted-Cross-Domain-Policies", "none")
    response.headers.setdefault("X-DNS-Prefetch-Control", "off")
    response.headers.setdefault("Cross-Origin-Resource-Policy", "cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()")
    if "server" in response.headers:
        del response.headers["server"]
    if "x-powered-by" in response.headers:
        del response.headers["x-powered-by"]
    if IS_PRODUCTION:
        response.headers.setdefault(
            "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
        )
    if request.url.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")
    return response

app.include_router(portal_router)


@app.on_event("startup")
def on_startup():
    """Apply safe additive migrations, seed initial records if empty, purge stale tokens, and warm ML model."""
    apply_safe_migrations()
    db = SessionLocal()
    try:
        if db.query(OpdToken).count() == 0:
            seed_database(reset=False, target_tokens=2000)
        else:
            get_model_info(db)
        ensure_portal_seed_data(db)
        # Purge expired sessions and used/expired password reset codes
        now = utc_now()
        db.query(UserSession).filter(UserSession.expires_at < now).delete()
        db.query(PasswordResetToken).filter(
            (PasswordResetToken.expires_at < now) | (PasswordResetToken.used == True)  # noqa: E712
        ).delete()
        db.commit()
    finally:
        db.close()


@app.get("/")
def root_status():
    """Friendly root endpoint so base backend URL returns 200 OK instead of 404."""
    payload: Dict[str, Any] = {
        "service": "CarePlus Connect API",
        "status": "ok",
        "health": "/api/health",
    }
    if not IS_PRODUCTION:
        payload["docs"] = "/docs"
    return payload


# --- Helper Serialization ---
def _doctor_to_out(db: Session, doc: Doctor) -> DoctorOut:
    waiting = (
        db.query(OpdToken)
        .filter(OpdToken.doctor_id == doc.id, OpdToken.status == "Waiting")
        .count()
    )
    serving = (
        db.query(OpdToken)
        .filter(OpdToken.doctor_id == doc.id, OpdToken.status == "Serving")
        .order_by(OpdToken.created_at.asc())
        .first()
    )
    return DoctorOut(
        id=doc.id,
        name=doc.name,
        department=doc.department,
        room_number=doc.room_number,
        avg_consultation_mins=doc.avg_consultation_mins,
        status=doc.status,
        active_waiting_count=waiting,
        serving_token=serving.token_number if serving else None,
        delay_mins=parse_delay_from_status(doc.status),
    )


def _token_to_out(tok: OpdToken, doc: Optional[Doctor] = None) -> TokenOut:
    d = doc or tok.doctor
    return TokenOut(
        id=tok.id,
        token_number=tok.token_number,
        patient_name=tok.patient_name,
        doctor_id=tok.doctor_id,
        doctor_name=d.name if d else None,
        department=d.department if d else None,
        room_number=d.room_number if d else None,
        doctor_status=d.status if d else None,
        appointment_time=tok.appointment_time,
        priority_type=tok.priority_type,
        status=tok.status,
        predicted_wait_mins=round(float(tok.predicted_wait_mins), 1),
        created_at=tok.created_at,
    )


def _station_to_out(st: DiagnosticStation) -> StationOut:
    return StationOut(
        id=st.id,
        station_name=st.station_name,
        floor=st.floor,
        current_queue_count=st.current_queue_count,
        avg_test_mins=st.avg_test_mins,
        estimated_wait_mins=compute_station_wait(st),
        utilization_pct=compute_station_utilization(st),
    )


def _lab_to_out(rep: LabReport) -> LabReportOut:
    try:
        raw_bm = json.loads(rep.biomarkers_json)
    except json.JSONDecodeError:
        raw_bm = []
    enriched = enrich_biomarkers(raw_bm)
    attention = sum(1 for b in enriched if b["status"] == "Attention Needed")
    borderline = sum(1 for b in enriched if b["status"] == "Borderline")
    overall = "Attention Needed" if attention else ("Borderline" if borderline else "Normal")
    return LabReportOut(
        id=rep.id,
        report_code=rep.report_code,
        patient_name=rep.patient_name,
        test_category=rep.test_category,
        biomarkers=enriched,
        created_at=rep.created_at,
        flagged_count=attention + borderline,
        overall_status=overall,
    )


def _priority_rank(priority: str) -> int:
    return {"Emergency": 0, "Senior Citizen": 1, "Normal": 2}.get(priority, 2)


def _recalculate_doctor_queue(db: Session, doc: Doctor) -> List[OpdToken]:
    """Recalculate ML predicted wait times for all active Waiting tokens of a doctor."""
    delay_mins = parse_delay_from_status(doc.status)
    waiting_tokens = (
        db.query(OpdToken)
        .filter(OpdToken.doctor_id == doc.id, OpdToken.status == "Waiting")
        .all()
    )
    # Sort queue by priority tier first, then creation timestamp
    waiting_tokens.sort(key=lambda t: (_priority_rank(t.priority_type), t.created_at, t.id))

    for idx, tok in enumerate(waiting_tokens):
        patients_ahead = idx + 1  # +1 for currently serving patient (or next slot)
        tok.predicted_wait_mins = predict_wait_time(
            department=doc.department,
            priority_type=tok.priority_type,
            appointment_time=tok.appointment_time,
            avg_consultation_mins=doc.avg_consultation_mins,
            patients_ahead=patients_ahead,
            day_of_week=tok.created_at.weekday(),
            doctor_delay_mins=delay_mins,
            db=db,
        )
    db.commit()
    return waiting_tokens


def _generate_next_token_number(db: Session) -> str:
    """Generate a clean unique live token code like ZYD-501."""
    existing = db.query(OpdToken.token_number).all()
    max_num = 450
    for (num_str,) in existing:
        if num_str.startswith("ZYD-") and num_str[4:].isdigit():
            max_num = max(max_num, int(num_str[4:]))
    return f"ZYD-{max_num + 1}"


def _generate_next_report_code(db: Session) -> str:
    existing = db.query(LabReport.report_code).all()
    max_num = 2400
    for (code,) in existing:
        if code.startswith("ZYD-LAB-") and code[8:].isdigit():
            max_num = max(max_num, int(code[8:]))
    return f"ZYD-LAB-{max_num + 1}"


# --- Health & Meta ---
@app.get("/api/health")
def health_check(db: Session = Depends(get_db)):
    return {
        "status": "ok",
        "db_dialect": DB_DIALECT,
        "hospital": "CarePlus Hospital, Ahmedabad (Main Campus & Oncology Wing)",
        "counts": {
            "doctors": db.query(Doctor).count(),
            "opd_tokens": db.query(OpdToken).count(),
            "active_tokens": db.query(OpdToken)
            .filter(OpdToken.status.in_(["Waiting", "Serving"]))
            .count(),
            "diagnostic_stations": db.query(DiagnosticStation).count(),
            "lab_reports": db.query(LabReport).count(),
        },
        "ml_model": get_model_info(db),
    }


def _normalize_indian_mobile(raw: str) -> str:
    digits = re.sub(r"\D", "", raw or "")
    if digits.startswith("91") and len(digits) == 12:
        digits = digits[2:]
    if len(digits) != 10:
        raise HTTPException(
            status_code=400,
            detail="Please enter a valid 10-digit mobile number.",
        )
    return f"+91 {digits[:5]} {digits[5:]}"


def _compute_alert_time(predicted_wait_mins: float, notify_before_mins: int) -> tuple[str, str]:
    wait_int = max(0, int(round(predicted_wait_mins)))
    if wait_int <= notify_before_mins:
        return "Send Now", "Ready to Send"
    alert_dt = datetime.now() + timedelta(minutes=wait_int - notify_before_mins)
    return alert_dt.strftime("%I:%M %p"), "Scheduled"


def _mask_phone(phone: str) -> str:
    digits = re.sub(r"\D", "", phone or "")
    if len(digits) <= 4:
        return "****"
    return f"******{digits[-4:]}"


def _build_alert_out(alert: PatientAlert, tok: Optional[OpdToken] = None) -> PatientAlertOut:
    doc_name = tok.doctor.name if (tok and tok.doctor) else "your CarePlus doctor"
    room = tok.doctor.room_number if (tok and tok.doctor) else "OPD Block A"
    pname = tok.patient_name if tok else "Patient"
    preview = (
        f"CarePlus Connect Reminder: Hi {pname}, token {alert.token_number} with {doc_name} "
        f"({room}) is coming up in ~{alert.notify_before_mins} mins. Please proceed toward the lounge."
    )
    return PatientAlertOut(
        token_number=alert.token_number,
        mobile_number=_mask_phone(alert.mobile_number),
        notify_before_mins=alert.notify_before_mins,
        scheduled_alert_time=alert.scheduled_alert_time,
        status=alert.status,
        preview_message=preview,
        updated_at=alert.updated_at,
    )


@app.post("/api/alerts/subscribe", response_model=PatientAlertOut)
def subscribe_patient_alert(
    payload: PatientAlertSubscribe,
    request: Request,
    db: Session = Depends(get_db),
):
    ip = request.headers.get("x-forwarded-for", "").split(",")[0].strip() or (
        request.client.host if request.client else "unknown"
    )
    _public_rate_limit(f"alert_sub:{ip}", max_requests=10, window_seconds=600)
    tok_num = payload.token_number.strip().upper()
    if not re.fullmatch(r"[A-Z0-9-]{2,24}", tok_num):
        raise HTTPException(status_code=400, detail="Invalid token number format.")
    tok = (
        db.query(OpdToken)
        .options(joinedload(OpdToken.doctor))
        .filter(OpdToken.token_number.ilike(tok_num))
        .first()
    )
    if not tok:
        raise HTTPException(status_code=404, detail=f"Token '{tok_num}' not found.")

    clean_phone = _normalize_indian_mobile(payload.mobile_number)
    alert_time, alert_status = _compute_alert_time(
        tok.predicted_wait_mins, payload.notify_before_mins
    )
    existing = (
        db.query(PatientAlert)
        .filter(PatientAlert.token_number == tok.token_number)
        .first()
    )
    if existing:
        existing.mobile_number = clean_phone
        existing.notify_before_mins = payload.notify_before_mins
        existing.scheduled_alert_time = alert_time
        existing.status = alert_status
        existing.updated_at = datetime.now()
        alert = existing
    else:
        alert = PatientAlert(
            token_number=tok.token_number,
            mobile_number=clean_phone,
            notify_before_mins=payload.notify_before_mins,
            scheduled_alert_time=alert_time,
            status=alert_status,
            updated_at=datetime.now(),
        )
        db.add(alert)
    db.commit()
    db.refresh(alert)
    return _build_alert_out(alert, tok)


@app.get("/api/alerts/{token_number}", response_model=Optional[PatientAlertOut])
def get_patient_alert(
    token_number: str,
    request: Request,
    db: Session = Depends(get_db),
):
    ip = request.headers.get("x-forwarded-for", "").split(",")[0].strip() or (
        request.client.host if request.client else "unknown"
    )
    _public_rate_limit(f"alert_get:{ip}", max_requests=30, window_seconds=300)
    clean_tok = token_number.strip().upper()
    if not re.fullmatch(r"[A-Z0-9-]{2,24}", clean_tok):
        raise HTTPException(status_code=400, detail="Invalid token number format.")
    tok = (
        db.query(OpdToken)
        .options(joinedload(OpdToken.doctor))
        .filter(OpdToken.token_number.ilike(clean_tok))
        .first()
    )
    if not tok:
        return None
    alert = (
        db.query(PatientAlert)
        .filter(PatientAlert.token_number == tok.token_number)
        .first()
    )
    if not alert:
        return None
    # Keep scheduled time fresh against live predicted wait
    alert_time, alert_status = _compute_alert_time(
        tok.predicted_wait_mins, alert.notify_before_mins
    )
    if alert.scheduled_alert_time != alert_time or alert.status != alert_status:
        alert.scheduled_alert_time = alert_time
        alert.status = alert_status
        db.commit()
        db.refresh(alert)
    return _build_alert_out(alert, tok)


@app.delete("/api/alerts/{token_number}")
def delete_patient_alert(
    token_number: str,
    request: Request,
    db: Session = Depends(get_db),
):
    ip = request.headers.get("x-forwarded-for", "").split(",")[0].strip() or (
        request.client.host if request.client else "unknown"
    )
    _public_rate_limit(f"alert_del:{ip}", max_requests=10, window_seconds=600)
    clean_tok = token_number.strip().upper()
    if not re.fullmatch(r"[A-Z0-9-]{2,24}", clean_tok):
        raise HTTPException(status_code=400, detail="Invalid token number format.")
    alert = (
        db.query(PatientAlert)
        .filter(PatientAlert.token_number.ilike(clean_tok))
        .first()
    )
    if alert:
        db.delete(alert)
        db.commit()
    return {"deleted": True}


@app.get("/api/departments")
def list_departments(db: Session = Depends(get_db)):
    depts = [row[0] for row in db.query(Doctor.department).distinct().order_by(Doctor.department).all()]
    return {"departments": depts}


# --- Doctors CRUD ---
@app.get("/api/doctors", response_model=List[DoctorOut])
def list_doctors(department: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(Doctor)
    if department:
        q = q.filter(Doctor.department == department)
    docs = q.order_by(Doctor.department.asc(), Doctor.name.asc()).all()
    return [_doctor_to_out(db, d) for d in docs]


@app.post("/api/doctors", response_model=DoctorOut, status_code=201)
def create_doctor(
    payload: DoctorCreate,
    db: Session = Depends(get_db),
    _admin=Depends(require_roles("admin")),
):
    doc = Doctor(
        name=payload.name.strip(),
        department=payload.department.strip(),
        room_number=payload.room_number.strip(),
        avg_consultation_mins=payload.avg_consultation_mins,
        status=payload.status.strip() or "Available",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return _doctor_to_out(db, doc)


@app.put("/api/doctors/{doctor_id}", response_model=DoctorOut)
def update_doctor(
    doctor_id: int,
    payload: DoctorUpdate,
    db: Session = Depends(get_db),
    _admin=Depends(require_roles("admin")),
):
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found")
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(doc, field, val)
    db.commit()
    db.refresh(doc)
    _recalculate_doctor_queue(db, doc)
    return _doctor_to_out(db, doc)


@app.delete("/api/doctors/{doctor_id}")
def delete_doctor(
    doctor_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(require_roles("admin")),
):
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found")
    db.delete(doc)
    db.commit()
    return {"deleted": True, "id": doctor_id}


@app.post("/api/doctors/{doctor_id}/simulate-delay", response_model=DoctorDelayResponse)
def simulate_doctor_delay(
    doctor_id: int,
    payload: DoctorDelayRequest,
    db: Session = Depends(get_db),
    _admin=Depends(require_roles("admin")),
):
    """Simulate a doctor emergency delay (+15 mins default), update DB, and recalculate all active tokens."""
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found")

    prev_delay = parse_delay_from_status(doc.status)
    total_delay = prev_delay + payload.delay_mins
    doc.status = f"Delayed (+{total_delay} mins)"
    db.commit()
    db.refresh(doc)

    updated_tokens = _recalculate_doctor_queue(db, doc)
    alert_msg = (
        f"CarePlus Connect Alert: {doc.name} ({doc.department}, {doc.room_number}) is experiencing "
        f"a +{payload.delay_mins} min clinical delay due to {payload.reason}. "
        f"Updated wait times have been pushed to {len(updated_tokens)} active patient(s). "
        f"Please relax in OPD Block A Lounge — you will be alerted 15 mins prior to your turn."
    )
    return DoctorDelayResponse(
        doctor=_doctor_to_out(db, doc),
        delay_added_mins=payload.delay_mins,
        total_delay_mins=total_delay,
        tokens_updated=len(updated_tokens),
        alert_message=alert_msg,
        channels_dispatched=["WhatsApp Business API", "SMS Gateway (Ahmedabad)", "In-App Live Banner"],
        updated_tokens=[_token_to_out(t, doc) for t in updated_tokens],
    )


@app.post("/api/doctors/{doctor_id}/clear-delay", response_model=DoctorOut)
def clear_doctor_delay(
    doctor_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(require_roles("admin")),
):
    """Restore a delayed doctor back to Available status and recalculate queue wait times."""
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found")
    doc.status = "Available"
    db.commit()
    db.refresh(doc)
    _recalculate_doctor_queue(db, doc)
    return _doctor_to_out(db, doc)


# --- OPD Tokens CRUD & Live Queue Tracking ---
@app.get("/api/tokens", response_model=List[TokenOut])
def list_tokens(
    doctor_id: Optional[int] = None,
    department: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = Query(default=100, ge=1, le=500),
    active_only: bool = False,
    db: Session = Depends(get_db),
    _staff=Depends(require_roles("admin", "doctor")),
):
    q = db.query(OpdToken).options(joinedload(OpdToken.doctor))
    if doctor_id is not None:
        q = q.filter(OpdToken.doctor_id == doctor_id)
    if department:
        q = q.join(Doctor).filter(Doctor.department == department)
    if active_only:
        q = q.filter(OpdToken.status.in_(["Waiting", "Serving"]))
    elif status:
        q = q.filter(OpdToken.status == status)
    if search:
        pattern = f"%{search.strip()}%"
        q = q.filter(
            (OpdToken.token_number.ilike(pattern)) | (OpdToken.patient_name.ilike(pattern))
        )

    tokens = q.order_by(desc(OpdToken.created_at), desc(OpdToken.id)).limit(limit).all()
    return [_token_to_out(t) for t in tokens]


@app.post("/api/tokens", response_model=TokenOut, status_code=201)
def create_token(
    payload: TokenCreate,
    db: Session = Depends(get_db),
    _staff=Depends(require_roles("admin", "doctor")),
):
    doc = db.query(Doctor).filter(Doctor.id == payload.doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Selected doctor not found")

    token_num = payload.token_number.strip().upper() if payload.token_number else _generate_next_token_number(db)
    existing = db.query(OpdToken).filter(OpdToken.token_number == token_num).first()
    if existing:
        token_num = _generate_next_token_number(db)

    now = datetime.now()
    appt_time = payload.appointment_time.strip() if payload.appointment_time else now.strftime("%H:%M")

    priority = payload.priority_type if payload.priority_type in ("Normal", "Senior Citizen", "Emergency") else "Normal"
    tok_status = payload.status if payload.status in ("Waiting", "Serving", "Completed", "Cancelled") else "Waiting"

    waiting_ahead = (
        db.query(OpdToken)
        .filter(OpdToken.doctor_id == doc.id, OpdToken.status.in_(["Waiting", "Serving"]))
        .count()
    )
    est_wait = (
        0.0
        if tok_status in ("Serving", "Completed", "Cancelled")
        else predict_wait_time(
            department=doc.department,
            priority_type=priority,
            appointment_time=appt_time,
            avg_consultation_mins=doc.avg_consultation_mins,
            patients_ahead=max(1, waiting_ahead),
            day_of_week=now.weekday(),
            doctor_delay_mins=parse_delay_from_status(doc.status),
            db=db,
        )
    )

    tok = OpdToken(
        token_number=token_num,
        patient_name=payload.patient_name.strip(),
        doctor_id=doc.id,
        appointment_time=appt_time,
        priority_type=priority,
        status=tok_status,
        predicted_wait_mins=est_wait,
        created_at=now,
    )
    db.add(tok)
    db.commit()
    db.refresh(tok)

    if tok_status == "Waiting":
        _recalculate_doctor_queue(db, doc)
        db.refresh(tok)

    return _token_to_out(tok, doc)


@app.put("/api/tokens/{token_id}", response_model=TokenOut)
def update_token(
    token_id: int,
    payload: TokenUpdate,
    db: Session = Depends(get_db),
    _staff=Depends(require_roles("admin", "doctor")),
):
    tok = db.query(OpdToken).options(joinedload(OpdToken.doctor)).filter(OpdToken.id == token_id).first()
    if not tok:
        raise HTTPException(status_code=404, detail="Token not found")
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(tok, field, val)
    db.commit()
    db.refresh(tok)
    if tok.doctor:
        _recalculate_doctor_queue(db, tok.doctor)
        db.refresh(tok)
    return _token_to_out(tok)


@app.delete("/api/tokens/{token_id}")
def delete_token(
    token_id: int,
    db: Session = Depends(get_db),
    _staff=Depends(require_roles("admin", "doctor")),
):
    tok = db.query(OpdToken).options(joinedload(OpdToken.doctor)).filter(OpdToken.id == token_id).first()
    if not tok:
        raise HTTPException(status_code=404, detail="Token not found")
    doc = tok.doctor
    db.delete(tok)
    db.commit()
    if doc:
        _recalculate_doctor_queue(db, doc)
    return {"deleted": True, "id": token_id}


def _build_queue_status(db: Session, tok: OpdToken) -> QueueStatusOut:
    doc = tok.doctor
    active_tokens = (
        db.query(OpdToken)
        .filter(OpdToken.doctor_id == doc.id, OpdToken.status.in_(["Serving", "Waiting"]))
        .all()
    )
    serving = [t for t in active_tokens if t.status == "Serving"]
    waiting = [t for t in active_tokens if t.status == "Waiting"]
    waiting.sort(key=lambda t: (_priority_rank(t.priority_type), t.created_at, t.id))
    ordered = serving + waiting

    current_serving_num = serving[0].token_number if serving else (waiting[0].token_number if waiting else None)

    if tok.status == "Completed":
        patients_ahead = 0
        progress = 100
        wait_mins = 0.0
    elif tok.status == "Serving":
        patients_ahead = 0
        progress = 95
        wait_mins = 0.0
    elif tok.status == "Cancelled":
        patients_ahead = 0
        progress = 0
        wait_mins = 0.0
    else:
        try:
            pos = next(i for i, t in enumerate(ordered) if t.id == tok.id)
        except StopIteration:
            pos = len(waiting)
        patients_ahead = pos
        total_q = max(1, len(ordered))
        progress = max(10, min(92, int(round(((total_q - pos) / total_q) * 90))))
        wait_mins = predict_wait_time(
            department=doc.department,
            priority_type=tok.priority_type,
            appointment_time=tok.appointment_time,
            avg_consultation_mins=doc.avg_consultation_mins,
            patients_ahead=patients_ahead,
            day_of_week=tok.created_at.weekday(),
            doctor_delay_mins=parse_delay_from_status(doc.status),
            db=db,
        )
        tok.predicted_wait_mins = wait_mins
        db.commit()

    eta_dt = datetime.now() + timedelta(minutes=int(round(wait_mins)))
    return QueueStatusOut(
        token=_token_to_out(tok, doc),
        doctor=_doctor_to_out(db, doc),
        current_token_serving=current_serving_num,
        patients_ahead=patients_ahead,
        total_active_in_queue=len(ordered),
        predicted_wait_mins=round(float(wait_mins), 1),
        progress_percent=progress,
        estimated_call_time=eta_dt.strftime("%I:%M %p"),
        queue_preview=[_token_to_out(t, doc) for t in ordered[:10]],
        ml_model_info=get_model_info(db),
    )


@app.get("/api/queue/status/{token_number}", response_model=QueueStatusOut)
def get_queue_status_by_token(
    token_number: str,
    request: Request,
    db: Session = Depends(get_db),
):
    ip = request.headers.get("x-forwarded-for", "").split(",")[0].strip() or (
        request.client.host if request.client else "unknown"
    )
    _public_rate_limit(f"queue_lookup:{ip}", max_requests=30, window_seconds=60)
    clean_tok = token_number.strip().upper()
    if not re.fullmatch(r"[A-Z0-9-]{2,24}", clean_tok):
        raise HTTPException(status_code=400, detail="Invalid token number format.")
    tok = (
        db.query(OpdToken)
        .options(joinedload(OpdToken.doctor))
        .filter(OpdToken.token_number.ilike(clean_tok))
        .first()
    )
    if not tok:
        raise HTTPException(
            status_code=404,
            detail=f"Token '{clean_tok}' not found. Please check your token number.",
        )
    return _build_queue_status(db, tok)


@app.get("/api/queue/doctor/{doctor_id}", response_model=QueueStatusOut)
def get_queue_status_by_doctor(
    doctor_id: int,
    request: Request,
    db: Session = Depends(get_db),
):
    ip = request.headers.get("x-forwarded-for", "").split(",")[0].strip() or (
        request.client.host if request.client else "unknown"
    )
    _public_rate_limit(f"queue_doc:{ip}", max_requests=40, window_seconds=60)
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found")
    # Pick last waiting token (or serving) as preview target for doctor selection
    active = (
        db.query(OpdToken)
        .options(joinedload(OpdToken.doctor))
        .filter(OpdToken.doctor_id == doctor_id, OpdToken.status == "Waiting")
        .order_by(OpdToken.created_at.desc())
        .first()
    )
    if not active:
        active = (
            db.query(OpdToken)
            .options(joinedload(OpdToken.doctor))
            .filter(OpdToken.doctor_id == doctor_id)
            .order_by(OpdToken.created_at.desc())
            .first()
        )
    if not active:
        raise HTTPException(
            status_code=404,
            detail=f"No tokens exist yet for {doc.name}. Generate one from Admin View!",
        )
    return _build_queue_status(db, active)


# --- Diagnostic Stations & Dynamic Greedy Router ---
@app.get("/api/stations", response_model=List[StationOut])
def list_stations(db: Session = Depends(get_db)):
    stations = db.query(DiagnosticStation).order_by(DiagnosticStation.id.asc()).all()
    return [_station_to_out(s) for s in stations]


@app.post("/api/stations", response_model=StationOut, status_code=201)
def create_station(
    payload: StationCreate,
    db: Session = Depends(get_db),
    _admin=Depends(require_roles("admin")),
):
    st = DiagnosticStation(**payload.model_dump())
    db.add(st)
    db.commit()
    db.refresh(st)
    return _station_to_out(st)


@app.put("/api/stations/{station_id}", response_model=StationOut)
def update_station(
    station_id: int,
    payload: StationUpdate,
    db: Session = Depends(get_db),
    _admin=Depends(require_roles("admin")),
):
    st = db.query(DiagnosticStation).filter(DiagnosticStation.id == station_id).first()
    if not st:
        raise HTTPException(status_code=404, detail="Diagnostic station not found")
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(st, field, val)
    db.commit()
    db.refresh(st)
    return _station_to_out(st)


@app.post("/api/diagnostics/route", response_model=RouteRecommendation)
def recommend_diagnostic_route(payload: RouteRequest, db: Session = Depends(get_db)):
    stations = db.query(DiagnosticStation).all()
    result = compute_greedy_route(
        stations=stations,
        completed_station_names=payload.completed_station_names,
        package_name=payload.package_name,
    )
    return RouteRecommendation(**result)


# --- Lab Reports & Multilingual Explainer ---
@app.get("/api/lab-reports", response_model=List[LabReportOut])
def list_lab_reports(
    db: Session = Depends(get_db),
    _staff=Depends(require_roles("admin", "doctor")),
):
    reports = db.query(LabReport).order_by(desc(LabReport.created_at), desc(LabReport.id)).all()
    return [_lab_to_out(r) for r in reports]


def _get_or_create_explanation(db: Session, rep: LabReport, lang: str) -> Dict[str, Any]:
    """Use cached Gemini summary in SQLite when available, otherwise call Gemini and cache."""
    raw_bm = json.loads(rep.biomarkers_json)
    cached = (
        db.query(LabReportSummaryCache)
        .filter(
            LabReportSummaryCache.report_code == rep.report_code,
            LabReportSummaryCache.language == lang,
        )
        .first()
    )
    cached_payload = None
    if cached:
        try:
            cached_payload = json.loads(cached.summary_json)
            cached_payload["ai_model"] = cached.ai_model
        except json.JSONDecodeError:
            cached_payload = None

    if cached_payload is not None:
        exp = generate_explanation(
            patient_name=rep.patient_name,
            test_category=rep.test_category,
            biomarkers=raw_bm,
            language=lang,
            use_ai=False,
            cached_ai=cached_payload,
        )
    else:
        enriched = enrich_biomarkers(raw_bm)
        ai_res = generate_ai_lab_summary(
            patient_name=rep.patient_name,
            test_category=rep.test_category,
            biomarkers=enriched,
            language=lang,
        )
        if ai_res:
            db.add(
                LabReportSummaryCache(
                    report_code=rep.report_code,
                    language=lang,
                    summary_json=json.dumps(ai_res, ensure_ascii=False),
                    ai_model=ai_res.get("ai_model", "gemini-3.5-flash-lite"),
                    created_at=datetime.now(),
                )
            )
            db.commit()
        exp = generate_explanation(
            patient_name=rep.patient_name,
            test_category=rep.test_category,
            biomarkers=raw_bm,
            language=lang,
            use_ai=False,
            cached_ai=ai_res,
        )

    exp["id"] = rep.id
    exp["report_code"] = rep.report_code
    exp["created_at"] = rep.created_at.isoformat()
    return exp


@app.post("/api/lab-reports", response_model=LabReportOut, status_code=201)
def create_lab_report(
    payload: LabReportCreate,
    db: Session = Depends(get_db),
    _admin=Depends(require_roles("admin")),
):
    code = payload.report_code.strip().upper() if payload.report_code else _generate_next_report_code(db)
    if db.query(LabReport).filter(LabReport.report_code == code).first():
        code = _generate_next_report_code(db)

    raw_bm = [b.model_dump() for b in payload.biomarkers]
    rep = LabReport(
        report_code=code,
        patient_name=payload.patient_name.strip(),
        test_category=payload.test_category.strip(),
        biomarkers_json=json.dumps(raw_bm),
        created_at=datetime.now(),
    )
    db.add(rep)
    db.commit()
    db.refresh(rep)

    # Immediately generate & cache the Gemini AI summary when hospital adds a report
    _get_or_create_explanation(db, rep, "en")
    return _lab_to_out(rep)


@app.post("/api/lab-reports/upload-pdf", response_model=LabReportOut, status_code=201)
async def upload_lab_report_pdf(
    file: UploadFile = File(...),
    patient_name: str = Form(default=""),
    test_category: str = Form(default=""),
    db: Session = Depends(get_db),
    _admin=Depends(require_roles("admin")),
):
    """Upload a lab report PDF: Gemini extracts biomarkers, writes a simple patient summary,
    saves the report in SQLite, and returns the generated Report Code.
    """
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a valid .pdf lab report file.")

    pdf_bytes = await file.read(10 * 1024 * 1024 + 1)
    if len(pdf_bytes) == 0:
        raise HTTPException(status_code=400, detail="The uploaded PDF file is empty.")
    if len(pdf_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="PDF file must be under 10 MB.")
    if not pdf_bytes.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="Uploaded file is not a valid PDF document.")

    ai_parsed = extract_and_summarize_pdf(
        pdf_bytes=pdf_bytes,
        patient_name_hint=patient_name,
        test_category_hint=test_category,
    )
    if not ai_parsed:
        raise HTTPException(
            status_code=502,
            detail="Could not process PDF with AI right now. Verify the PDF is readable and GEMINI_API_KEY is active.",
        )

    code = _generate_next_report_code(db)
    final_name = (patient_name.strip() or ai_parsed["patient_name"])[:120]
    final_category = (test_category.strip() or ai_parsed["test_category"])[:80]
    biomarkers = ai_parsed["biomarkers"]

    rep = LabReport(
        report_code=code,
        patient_name=final_name,
        test_category=final_category,
        biomarkers_json=json.dumps(biomarkers),
        created_at=datetime.now(),
    )
    db.add(rep)
    db.commit()
    db.refresh(rep)

    # Cache the Gemini plain-language summary immediately for instant Patient View loading
    summary_payload = {
        "compassionate_summary": ai_parsed["compassionate_summary"],
        "key_takeaways": ai_parsed.get("key_takeaways", []),
        "biomarker_details": ai_parsed.get("biomarker_details", {}),
        "biomarker_notes": ai_parsed.get("biomarker_notes", {}),
        "next_steps": ai_parsed.get("next_steps", []),
        "lifestyle_tips": ai_parsed.get("lifestyle_tips", []),
        "when_to_seek_care": ai_parsed.get("when_to_seek_care", []),
        "recommended_specialist": ai_parsed.get("recommended_specialist", ""),
        "smart_questions": ai_parsed["smart_questions"],
        "ai_model": ai_parsed.get("ai_model", "gemini-3.5-flash-lite"),
    }
    db.add(
        LabReportSummaryCache(
            report_code=rep.report_code,
            language="en",
            summary_json=json.dumps(summary_payload, ensure_ascii=False),
            ai_model=summary_payload["ai_model"],
            created_at=datetime.now(),
        )
    )
    db.commit()

    return _lab_to_out(rep)


@app.delete("/api/lab-reports/{report_id}")
def delete_lab_report(
    report_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(require_roles("admin")),
):
    rep = db.query(LabReport).filter(LabReport.id == report_id).first()
    if not rep:
        raise HTTPException(status_code=404, detail="Lab report not found")
    db.query(LabReportSummaryCache).filter(
        LabReportSummaryCache.report_code == rep.report_code
    ).delete()
    db.delete(rep)
    db.commit()
    return {"deleted": True, "id": report_id}


@app.get("/api/lab-reports/{report_id}/explain")
def explain_lab_report(
    report_id: int,
    lang: str = Query(default="en", pattern="^(en|gu|hi)$"),
    db: Session = Depends(get_db),
    _staff=Depends(require_roles("admin", "doctor")),
):
    rep = db.query(LabReport).filter(LabReport.id == report_id).first()
    if not rep:
        raise HTTPException(status_code=404, detail="Lab report not found")
    return _get_or_create_explanation(db, rep, lang)


@app.get("/api/lab-reports/lookup/{report_code}")
def lookup_and_explain_lab_report(
    report_code: str,
    request: Request,
    lang: str = Query(default="en", pattern="^(en|gu|hi)$"),
    db: Session = Depends(get_db),
):
    """Patient-facing private lookup: fetch & explain a single lab report by its exact Report Code."""
    client_ip = request.headers.get("x-forwarded-for", "").split(",")[0].strip() or (
        request.client.host if request.client else "unknown"
    )
    _public_rate_limit(f"lab_lookup:{client_ip}", max_requests=20, window_seconds=300)
    clean_code = report_code.strip().upper()
    if not re.fullmatch(r"[A-Z0-9-]{4,32}", clean_code):
        raise HTTPException(status_code=400, detail="Invalid report code format.")
    rep = (
        db.query(LabReport)
        .filter(LabReport.report_code.ilike(clean_code))
        .first()
    )
    if not rep:
        raise HTTPException(
            status_code=404,
            detail=f"No lab report found for '{clean_code}'. Please double-check the report code on your CarePlus receipt.",
        )
    return _get_or_create_explanation(db, rep, lang)


# --- Pandas-Powered Analytics Dashboard ---
@app.get("/api/analytics/overview")
def analytics_overview(
    db: Session = Depends(get_db),
    _staff=Depends(require_roles("admin", "doctor")),
):
    rows = (
        db.query(
            OpdToken.id,
            OpdToken.token_number,
            OpdToken.appointment_time,
            OpdToken.priority_type,
            OpdToken.status,
            OpdToken.predicted_wait_mins,
            OpdToken.created_at,
            Doctor.department,
            Doctor.name.label("doctor_name"),
        )
        .join(Doctor, OpdToken.doctor_id == Doctor.id)
        .all()
    )

    stations = db.query(DiagnosticStation).all()
    total_doctors = db.query(Doctor).count()
    delayed_doctors = (
        db.query(Doctor).filter(Doctor.status.ilike("%Delayed%")).count()
    )

    if not rows:
        return {
            "kpis": {
                "total_records": 0,
                "active_queue": 0,
                "avg_wait_mins": 0,
                "total_doctors": total_doctors,
                "delayed_doctors": delayed_doctors,
                "avg_station_utilization_pct": 0,
            },
            "wait_by_department": [],
            "peak_hour_heatmap": [],
            "priority_distribution": [],
            "station_utilization": [],
            "ml_model": get_model_info(db),
        }

    df = pd.DataFrame(
        rows,
        columns=[
            "id",
            "token_number",
            "appointment_time",
            "priority_type",
            "status",
            "predicted_wait_mins",
            "created_at",
            "department",
            "doctor_name",
        ],
    )
    df["hour"] = df["appointment_time"].apply(parse_hour)
    valid_df = df[df["status"] != "Cancelled"].copy()

    # 1. Avg OPD Wait Time by Department
    dept_stats = (
        valid_df.groupby("department", as_index=False)
        .agg(
            avg_wait_mins=("predicted_wait_mins", "mean"),
            token_count=("id", "count"),
            active_count=("status", lambda s: int(s.isin(["Waiting", "Serving"]).sum())),
        )
        .sort_values("avg_wait_mins", ascending=False)
    )
    wait_by_dept = [
        {
            "department": r["department"],
            "avg_wait_mins": round(float(r["avg_wait_mins"]), 1),
            "token_count": int(r["token_count"]),
            "active_count": int(r["active_count"]),
        }
        for _, r in dept_stats.iterrows()
    ]

    # 2. Peak Hour Bottleneck Heatmap (9 AM - 6 PM x Department)
    hours = list(range(9, 18))  # 9..17 representing 9 AM - 6 PM slots
    departments = sorted(valid_df["department"].unique().tolist())
    grouped_hd = (
        valid_df[valid_df["hour"].isin(hours)]
        .groupby(["department", "hour"], as_index=False)
        .agg(avg_wait=("predicted_wait_mins", "mean"), volume=("id", "count"))
    )
    lookup = {
        (r["department"], int(r["hour"])): (round(float(r["avg_wait"]), 1), int(r["volume"]))
        for _, r in grouped_hd.iterrows()
    }
    heatmap = []
    for dept in departments:
        cells = []
        for h in hours:
            avg_w, vol = lookup.get((dept, h), (0.0, 0))
            label = f"{h % 12 or 12} {'AM' if h < 12 else 'PM'}"
            cells.append(
                {"hour": h, "hour_label": label, "avg_wait_mins": avg_w, "volume": vol}
            )
        heatmap.append({"department": dept, "slots": cells})

    # 3. Priority breakdown
    prio_df = valid_df.groupby("priority_type", as_index=False).agg(
        count=("id", "count"),
        avg_wait=("predicted_wait_mins", "mean"),
    )
    priority_dist = [
        {
            "priority": r["priority_type"],
            "count": int(r["count"]),
            "avg_wait_mins": round(float(r["avg_wait"]), 1),
        }
        for _, r in prio_df.iterrows()
    ]

    # 4. Diagnostic Room Utilization %
    station_util = [
        {
            "id": s.id,
            "station_name": s.station_name,
            "floor": s.floor,
            "current_queue_count": s.current_queue_count,
            "avg_test_mins": s.avg_test_mins,
            "estimated_wait_mins": compute_station_wait(s),
            "utilization_pct": compute_station_utilization(s),
        }
        for s in stations
    ]
    avg_util = round(
        sum(s["utilization_pct"] for s in station_util) / max(1, len(station_util)), 1
    )

    active_q = int(df["status"].isin(["Waiting", "Serving"]).sum())
    avg_wait_all = round(float(valid_df["predicted_wait_mins"].mean()), 1)

    return {
        "kpis": {
            "total_records": int(len(df)),
            "active_queue": active_q,
            "avg_wait_mins": avg_wait_all,
            "total_doctors": total_doctors,
            "delayed_doctors": delayed_doctors,
            "avg_station_utilization_pct": avg_util,
            "lab_reports_count": db.query(LabReport).count(),
        },
        "wait_by_department": wait_by_dept,
        "peak_hour_heatmap": heatmap,
        "priority_distribution": priority_dist,
        "station_utilization": station_util,
        "ml_model": get_model_info(db),
    }


# --- ML Retrain, CSV Template, Bulk Upload & Reset ---
@app.post("/api/admin/retrain-model")
def retrain_model(
    db: Session = Depends(get_db),
    _admin=Depends(require_roles("admin")),
):
    try:
        meta = train_wait_time_model(db)
        return {"status": "retrained", "model": meta}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/admin/csv-template")
def download_csv_template(db: Session = Depends(get_db)):
    first_doc = db.query(Doctor).order_by(Doctor.id.asc()).first()
    doc_name = first_doc.name if first_doc else "Dr. Sameer Dani"
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["patient_name", "doctor_name", "appointment_time", "priority_type", "status"])
    writer.writerow(["Aarav Patel", doc_name, "10:30", "Normal", "Waiting"])
    writer.writerow(["Sarlaben Shah", doc_name, "11:00", "Senior Citizen", "Waiting"])
    writer.writerow(["Rohan Mehta", doc_name, "11:15", "Emergency", "Waiting"])
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=careplus_opd_bulk_template.csv"},
    )


@app.post("/api/admin/upload-csv")
async def upload_tokens_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _admin=Depends(require_roles("admin")),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a valid .csv file.")

    raw_csv = await file.read(5 * 1024 * 1024 + 1)
    if len(raw_csv) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="CSV file must be under 5 MB.")
    content = raw_csv.decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(content))
    required_cols = {"patient_name"}
    if not reader.fieldnames or not required_cols.issubset({c.strip().lower() for c in reader.fieldnames}):
        raise HTTPException(
            status_code=400,
            detail="CSV must include at least 'patient_name' column. Download the template for exact headers.",
        )

    doctors = db.query(Doctor).all()
    if not doctors:
        raise HTTPException(status_code=400, detail="No doctors exist in database.")
    doc_by_name = {d.name.strip().lower(): d for d in doctors}
    default_doc = doctors[0]

    imported = 0
    touched_docs = set()
    now = datetime.now()

    for row in reader:
        if imported >= 500:
            break
        norm = {k.strip().lower(): (v or "").strip() for k, v in row.items() if k}
        pname = _sanitize_csv_text(norm.get("patient_name", ""), 120)
        if not pname:
            continue
        dname = norm.get("doctor_name", "").lower()
        doc = doc_by_name.get(dname)
        if not doc:
            # Fuzzy fallback by doctor_id if supplied
            raw_id = norm.get("doctor_id", "")
            if raw_id.isdigit():
                doc = next((d for d in doctors if d.id == int(raw_id)), default_doc)
            else:
                doc = default_doc

        appt_time = norm.get("appointment_time") or now.strftime("%H:%M")
        priority = norm.get("priority_type") or "Normal"
        if priority not in ("Normal", "Senior Citizen", "Emergency"):
            priority = "Normal"
        status = norm.get("status") or "Waiting"
        if status not in ("Waiting", "Serving", "Completed", "Cancelled"):
            status = "Waiting"

        tok_num = norm.get("token_number") or _generate_next_token_number(db)
        if db.query(OpdToken).filter(OpdToken.token_number == tok_num).first():
            tok_num = _generate_next_token_number(db)

        est = 0.0 if status != "Waiting" else predict_wait_time(
            department=doc.department,
            priority_type=priority,
            appointment_time=appt_time,
            avg_consultation_mins=doc.avg_consultation_mins,
            patients_ahead=2,
            day_of_week=now.weekday(),
            doctor_delay_mins=parse_delay_from_status(doc.status),
            db=db,
        )
        db.add(
            OpdToken(
                token_number=tok_num,
                patient_name=pname,
                doctor_id=doc.id,
                appointment_time=appt_time,
                priority_type=priority,
                status=status,
                predicted_wait_mins=est,
                created_at=now + timedelta(seconds=imported),
            )
        )
        db.flush()
        touched_docs.add(doc.id)
        imported += 1

    db.commit()
    for doc_id in touched_docs:
        d = db.query(Doctor).filter(Doctor.id == doc_id).first()
        if d:
            _recalculate_doctor_queue(db, d)

    return {"status": "imported", "rows_imported": imported}


@app.post("/api/admin/reset-demo-data")
def reset_demo_data(_admin=Depends(require_roles("admin"))):
    """Reset SQLite database cleanly back to 2,000 realistic default records and retrain ML model."""
    summary = seed_database(reset=True, target_tokens=2000)
    return summary
