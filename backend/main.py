"""FastAPI backend for ZydusCare Flow: Smart OPD Queue & Patient Journey Companion."""

from __future__ import annotations

import csv
import io
import json
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

import pandas as pd
from fastapi import Depends, FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy import desc
from sqlalchemy.orm import Session, joinedload

from database import Base, SessionLocal, engine, get_db
from lab_explainer import enrich_biomarkers, generate_explanation
from models import DiagnosticStation, Doctor, LabReport, OpdToken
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
    title="ZydusCare Flow API",
    description=(
        "Smart OPD Queue, ML Wait-Time Predictor, Dynamic Diagnostic Router, "
        "Multilingual Lab Explainer & Hospital Operations API for Zydus Hospitals, Ahmedabad."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    """Ensure schema exists, seed initial 2,000 records if empty, and warm ML model."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(OpdToken).count() == 0:
            seed_database(reset=False, target_tokens=2000)
        else:
            # Ensure ML model file is loaded / auto-trained
            get_model_info(db)
    finally:
        db.close()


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
        "hospital": "Zydus Hospitals, Ahmedabad (S.G. Highway Main Campus & Cancer Hospital)",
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
def create_doctor(payload: DoctorCreate, db: Session = Depends(get_db)):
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
def update_doctor(doctor_id: int, payload: DoctorUpdate, db: Session = Depends(get_db)):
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
def delete_doctor(doctor_id: int, db: Session = Depends(get_db)):
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found")
    db.delete(doc)
    db.commit()
    return {"deleted": True, "id": doctor_id}


@app.post("/api/doctors/{doctor_id}/simulate-delay", response_model=DoctorDelayResponse)
def simulate_doctor_delay(
    doctor_id: int, payload: DoctorDelayRequest, db: Session = Depends(get_db)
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
        f"ZydusCare Alert: {doc.name} ({doc.department}, {doc.room_number}) is experiencing "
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
def clear_doctor_delay(doctor_id: int, db: Session = Depends(get_db)):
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
def create_token(payload: TokenCreate, db: Session = Depends(get_db)):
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
def update_token(token_id: int, payload: TokenUpdate, db: Session = Depends(get_db)):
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
def delete_token(token_id: int, db: Session = Depends(get_db)):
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
def get_queue_status_by_token(token_number: str, db: Session = Depends(get_db)):
    tok = (
        db.query(OpdToken)
        .options(joinedload(OpdToken.doctor))
        .filter(OpdToken.token_number.ilike(token_number.strip()))
        .first()
    )
    if not tok:
        raise HTTPException(
            status_code=404,
            detail=f"Token '{token_number}' not found. Try ZYD-402 or generate a new token in Admin View.",
        )
    return _build_queue_status(db, tok)


@app.get("/api/queue/doctor/{doctor_id}", response_model=QueueStatusOut)
def get_queue_status_by_doctor(doctor_id: int, db: Session = Depends(get_db)):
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
def create_station(payload: StationCreate, db: Session = Depends(get_db)):
    st = DiagnosticStation(**payload.model_dump())
    db.add(st)
    db.commit()
    db.refresh(st)
    return _station_to_out(st)


@app.put("/api/stations/{station_id}", response_model=StationOut)
def update_station(station_id: int, payload: StationUpdate, db: Session = Depends(get_db)):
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
def list_lab_reports(db: Session = Depends(get_db)):
    reports = db.query(LabReport).order_by(desc(LabReport.created_at), desc(LabReport.id)).all()
    return [_lab_to_out(r) for r in reports]


@app.post("/api/lab-reports", response_model=LabReportOut, status_code=201)
def create_lab_report(payload: LabReportCreate, db: Session = Depends(get_db)):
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
    return _lab_to_out(rep)


@app.delete("/api/lab-reports/{report_id}")
def delete_lab_report(report_id: int, db: Session = Depends(get_db)):
    rep = db.query(LabReport).filter(LabReport.id == report_id).first()
    if not rep:
        raise HTTPException(status_code=404, detail="Lab report not found")
    db.delete(rep)
    db.commit()
    return {"deleted": True, "id": report_id}


@app.get("/api/lab-reports/{report_id}/explain")
def explain_lab_report(
    report_id: int,
    lang: str = Query(default="en", pattern="^(en|gu|hi)$"),
    db: Session = Depends(get_db),
):
    rep = db.query(LabReport).filter(LabReport.id == report_id).first()
    if not rep:
        raise HTTPException(status_code=404, detail="Lab report not found")
    raw_bm = json.loads(rep.biomarkers_json)
    explanation = generate_explanation(
        patient_name=rep.patient_name,
        test_category=rep.test_category,
        biomarkers=raw_bm,
        language=lang,
    )
    explanation["id"] = rep.id
    explanation["report_code"] = rep.report_code
    explanation["created_at"] = rep.created_at.isoformat()
    return explanation


# --- Pandas-Powered Analytics Dashboard ---
@app.get("/api/analytics/overview")
def analytics_overview(db: Session = Depends(get_db)):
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
def retrain_model(db: Session = Depends(get_db)):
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
        headers={"Content-Disposition": "attachment; filename=zydus_opd_bulk_template.csv"},
    )


@app.post("/api/admin/upload-csv")
async def upload_tokens_csv(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a valid .csv file.")

    content = (await file.read()).decode("utf-8-sig", errors="replace")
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
        norm = {k.strip().lower(): (v or "").strip() for k, v in row.items() if k}
        pname = norm.get("patient_name", "")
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
def reset_demo_data():
    """Reset SQLite database cleanly back to 2,000 realistic default records and retrain ML model."""
    summary = seed_database(reset=True, target_tokens=2000)
    return summary
