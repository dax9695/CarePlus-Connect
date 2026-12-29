"""Protected 3-Portal REST APIs: Auth, Patient Portal, Doctor Portal, and Admin Portal.

Security invariants:
- Bcrypt password hashing (never plaintext).
- Server-side revocable opaque sessions stored SHA-256 hashed in `user_sessions`.
- Strict server-side role verification via `require_roles(...)`.
- Ownership verification on every patient-specific endpoint.
- Authorized doctor-patient relationship checks on every clinical endpoint.
- Transactional queue operations with `SELECT ... FOR UPDATE` on MySQL.
- Immutable audit logs for logins, record access, prescriptions & admin mutations.
"""

from __future__ import annotations

import hashlib
import os
import re
import secrets
import smtplib
import threading
import time
from collections import defaultdict, deque
from email.message import EmailMessage
from datetime import date, datetime, timedelta
from typing import Any, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, text
from sqlalchemy.orm import Session, joinedload

from auth import (
    clear_session_cookie,
    create_notification,
    create_session,
    extract_session_token,
    get_current_user,
    hash_password,
    require_roles,
    revoke_session,
    set_session_cookie,
    verify_password,
    write_audit_log,
)
from database import IS_MYSQL, get_db
from models import (
    Appointment,
    AuditLog,
    Consultation,
    Department,
    Doctor,
    MedicalRecord,
    Notification,
    OpdQueue,
    PasswordResetToken,
    Patient,
    Prescription,
    User,
    UserSession,
    utc_now,
)

portal_router = APIRouter()

TIME_SLOTS = [
    "09:00", "09:15", "09:30", "09:45",
    "10:00", "10:15", "10:30", "10:45",
    "11:00", "11:15", "11:30", "11:45",
    "12:00", "12:15", "12:30",
    "14:00", "14:15", "14:30", "14:45",
    "15:00", "15:15", "15:30", "15:45",
    "16:00", "16:15", "16:30", "16:45",
]


def _fmt_token(num: int) -> str:
    return f"TKN-{num:03d}"


def _calc_age(dob: Optional[date]) -> Optional[int]:
    if not dob:
        return None
    today = date.today()
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))


def _begin_write_lock(db: Session) -> None:
    """Acquire safe write lock on SQLite; on MySQL row-level FOR UPDATE handles locking."""
    if not IS_MYSQL:
        try:
            db.execute(text("BEGIN IMMEDIATE"))
        except Exception:
            pass


def _next_patient_code(db: Session) -> str:
    count = db.query(Patient).count()
    candidate = f"PAT-{1001 + count}"
    while db.query(Patient).filter(Patient.patient_code == candidate).first():
        count += 1
        candidate = f"PAT-{1001 + count}"
    return candidate


def _next_doctor_code(db: Session) -> str:
    count = db.query(Doctor).count()
    candidate = f"DOC-{101 + count}"
    while db.query(Doctor).filter(Doctor.doctor_code == candidate).first():
        count += 1
        candidate = f"DOC-{101 + count}"
    return candidate


def _get_patient_for_user(db: Session, user: User) -> Patient:
    pat = db.query(Patient).filter(Patient.user_id == user.id).first()
    if not pat:
        pat = Patient(user_id=user.id, patient_code=_next_patient_code(db))
        db.add(pat)
        db.commit()
        db.refresh(pat)
    return pat


def _get_doctor_for_user(db: Session, user: User) -> Doctor:
    doc = db.query(Doctor).filter(Doctor.user_id == user.id).first()
    if not doc:
        raise HTTPException(
            status_code=403,
            detail="No doctor profile linked to this account. Ask Admin to link your doctor record.",
        )
    return doc


def _recompute_queue_positions(db: Session, doctor_id: int, q_date: date) -> None:
    """Maintain contiguous 1..N ordering for active waiting items."""
    waiting = (
        db.query(OpdQueue)
        .filter(
            OpdQueue.doctor_id == doctor_id,
            OpdQueue.queue_date == q_date,
            OpdQueue.queue_status == "Waiting",
        )
        .order_by(OpdQueue.queue_position.asc(), OpdQueue.token_number.asc())
        .all()
    )
    for pos, q in enumerate(waiting, start=1):
        q.queue_position = pos


def _user_summary(db: Session, user: User) -> dict[str, Any]:
    out: dict[str, Any] = {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "phone": user.phone,
        "role": user.role,
        "status": user.status,
    }
    if user.role == "patient":
        pat = db.query(Patient).filter(Patient.user_id == user.id).first()
        if pat:
            out["patient_id"] = pat.id
            out["patient_code"] = pat.patient_code
    elif user.role == "doctor":
        doc = db.query(Doctor).filter(Doctor.user_id == user.id).first()
        if doc:
            out["doctor_id"] = doc.id
            out["doctor_code"] = doc.doctor_code
            out["department"] = doc.department
            out["room_number"] = doc.room_number
    return out


# ============================================================
# SCHEMAS
# ============================================================
def _validate_strong_password(password: str) -> None:
    """Enforce strong password policy: >=8 chars, lower, upper, digit, special char."""
    if len(password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters long.")
    if not re.search(r"[a-z]", password):
        raise HTTPException(status_code=400, detail="Password must include at least 1 lowercase letter.")
    if not re.search(r"[A-Z]", password):
        raise HTTPException(status_code=400, detail="Password must include at least 1 uppercase letter.")
    if not re.search(r"[0-9]", password):
        raise HTTPException(status_code=400, detail="Password must include at least 1 number.")
    if not re.search(r"[^A-Za-z0-9]", password):
        raise HTTPException(status_code=400, detail="Password must include at least 1 special character (!@#$%^&* etc.).")


def _send_reset_email(to_email: str, name: str, code: str) -> bool:
    """Send 6-digit password reset code via SMTP if configured in backend/.env."""
    host = os.environ.get("SMTP_HOST", "").strip()
    user = os.environ.get("SMTP_USER", "").strip()
    password = os.environ.get("SMTP_PASSWORD", "").strip()
    port = int(os.environ.get("SMTP_PORT", "587").strip() or "587")
    if not (host and user and password):
        return False
    try:
        msg = EmailMessage()
        msg["Subject"] = "CarePlus Connect — Password Reset Code"
        msg["From"] = os.environ.get("SMTP_FROM", user)
        msg["To"] = to_email
        msg.set_content(
            f"Hello {name},\n\n"
            f"Your CarePlus Connect password reset code is: {code}\n"
            f"This code expires in 15 minutes.\n\n"
            f"If you did not request this, you can safely ignore this email."
        )
        with smtplib.SMTP(host, port, timeout=15) as server:
            server.starttls()
            server.login(user, password)
            server.send_message(msg)
        return True
    except Exception as exc:
        print(f"[SMTP] Reset email failed: {exc}")
        return False


class ForgotPasswordIn(BaseModel):
    email: str = Field(..., min_length=5, max_length=160)


class ResetPasswordIn(BaseModel):
    email: str = Field(..., min_length=5, max_length=160)
    reset_code: str = Field(..., min_length=6, max_length=10)
    new_password: str = Field(..., min_length=8, max_length=128)


class RegisterPatientIn(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=160)
    phone: str = Field(..., min_length=8, max_length=25)
    password: str = Field(..., min_length=6, max_length=128)
    date_of_birth: Optional[date] = None
    gender: Optional[str] = Field(default="Prefer not to say", max_length=20)
    address: Optional[str] = Field(default="", max_length=255)


class LoginIn(BaseModel):
    email: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=1, max_length=128)
    expected_role: Optional[str] = Field(default=None)


class BookAppointmentIn(BaseModel):
    doctor_id: int
    appointment_date: date
    appointment_time: str = Field(..., min_length=4, max_length=20)
    reason: Optional[str] = Field(default="", max_length=255)


class ProfileUpdateIn(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=30)
    address: Optional[str] = Field(default=None, max_length=255)
    gender: Optional[str] = Field(default=None, max_length=20)
    date_of_birth: Optional[date] = None
    allergies: Optional[str] = None


class MedicineItem(BaseModel):
    medicine_name: str = Field(..., min_length=1, max_length=120)
    dosage: str = Field(..., min_length=1, max_length=80)
    frequency: str = Field(..., min_length=1, max_length=80)
    duration: str = Field(..., min_length=1, max_length=80)
    instructions: Optional[str] = Field(default="", max_length=255)


class ConsultationIn(BaseModel):
    appointment_id: int
    symptoms: str = Field(..., min_length=2)
    diagnosis: str = Field(..., min_length=2)
    consultation_notes: Optional[str] = ""
    follow_up_date: Optional[date] = None
    medicines: List[MedicineItem] = Field(default_factory=list)


class AdminCreatePatientIn(BaseModel):
    name: str
    email: str
    phone: str = ""
    password: str = "Patient@CarePlus2026"
    date_of_birth: Optional[date] = None
    gender: Optional[str] = "Male"
    address: Optional[str] = ""
    allergies: Optional[str] = ""


class AdminUpdatePatientIn(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    gender: Optional[str] = None
    allergies: Optional[str] = None
    medical_history: Optional[str] = None


class AdminCreateDoctorIn(BaseModel):
    name: str
    email: str
    phone: str = ""
    password: str = "Doctor@CarePlus2026"
    department_id: int
    room_number: str = "Block A - 210"
    specialization: str = ""
    qualification: str = "MBBS, MD"
    consultation_duration: int = 15


class AdminDepartmentIn(BaseModel):
    department_name: str = Field(..., min_length=2, max_length=80)
    description: Optional[str] = ""
    status: str = "active"


class AdminUpdateUserIn(BaseModel):
    role: Optional[str] = None
    status: Optional[str] = None


# ============================================================
_RATE_LIMIT_BUCKETS: dict[str, deque[float]] = defaultdict(deque)
_FAILED_LOGIN_BUCKETS: dict[str, deque[float]] = defaultdict(deque)
_RATE_LIMIT_LOCK = threading.Lock()
_ACCOUNT_LOCK_MAX_FAILS = 5
_ACCOUNT_LOCK_WINDOW_SECONDS = 900  # 15 minutes


def _client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    if fwd:
        return fwd
    return request.client.host if request.client else "unknown"


def _prune_bucket_map(buckets: dict[str, deque[float]], cutoff: float) -> None:
    if len(buckets) > 5000:
        stale_keys = [k for k, q in buckets.items() if not q or q[-1] < cutoff]
        for k in stale_keys:
            buckets.pop(k, None)


def _enforce_rate_limit(key: str, max_requests: int, window_seconds: int) -> None:
    now = time.monotonic()
    cutoff = now - window_seconds
    with _RATE_LIMIT_LOCK:
        _prune_bucket_map(_RATE_LIMIT_BUCKETS, cutoff)
        bucket = _RATE_LIMIT_BUCKETS[key]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= max_requests:
            raise HTTPException(
                status_code=429,
                detail="Too many attempts. Please wait a few minutes and try again.",
            )
        bucket.append(now)


def _check_account_lockout(email: str) -> None:
    now = time.monotonic()
    cutoff = now - _ACCOUNT_LOCK_WINDOW_SECONDS
    with _RATE_LIMIT_LOCK:
        _prune_bucket_map(_FAILED_LOGIN_BUCKETS, cutoff)
        bucket = _FAILED_LOGIN_BUCKETS.get(email)
        if not bucket:
            return
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= _ACCOUNT_LOCK_MAX_FAILS:
            raise HTTPException(
                status_code=429,
                detail="Account temporarily locked for 15 minutes after multiple failed sign-in attempts.",
            )


def _record_failed_login(email: str) -> None:
    now = time.monotonic()
    cutoff = now - _ACCOUNT_LOCK_WINDOW_SECONDS
    with _RATE_LIMIT_LOCK:
        _prune_bucket_map(_FAILED_LOGIN_BUCKETS, cutoff)
        bucket = _FAILED_LOGIN_BUCKETS[email]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        bucket.append(now)


def _clear_failed_logins(email: str) -> None:
    with _RATE_LIMIT_LOCK:
        _FAILED_LOGIN_BUCKETS.pop(email, None)


# 1. AUTH ROUTES (/api/auth/*)
# ============================================================
@portal_router.post("/api/auth/register", status_code=201)
def register_patient(
    payload: RegisterPatientIn,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    _enforce_rate_limit(f"register:{_client_ip(request)}", max_requests=5, window_seconds=600)
    _validate_strong_password(payload.password)
    email = payload.email.strip().lower()
    if db.query(User).filter(func.lower(User.email) == email).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    user = User(
        name=payload.name.strip(),
        email=email,
        phone=payload.phone.strip(),
        password_hash=hash_password(payload.password),
        role="patient",  # Never accept role from public registration!
        status="active",
    )
    db.add(user)
    db.flush()

    pat = Patient(
        user_id=user.id,
        patient_code=_next_patient_code(db),
        date_of_birth=payload.date_of_birth,
        gender=payload.gender,
        address=payload.address,
    )
    db.add(pat)
    db.commit()
    db.refresh(user)

    token = create_session(db, user)
    set_session_cookie(response, token)
    write_audit_log(db, user.id, "REGISTER_PATIENT", "user", str(user.id), f"Registered {email}")
    create_notification(
        db,
        user.id,
        "Welcome to CarePlus Connect Patient Portal",
        f"Your Patient ID is {pat.patient_code}. Book an appointment anytime to receive a live OPD token.",
    )
    return {
        "session_token": token,
        "user": _user_summary(db, user),
        "redirect_to": "/patient/dashboard",
    }


@portal_router.post("/api/auth/login")
def login(payload: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    ip = _client_ip(request)
    _enforce_rate_limit(f"login_ip:{ip}", max_requests=30, window_seconds=300)
    _enforce_rate_limit(f"login:{ip}:{email}", max_requests=10, window_seconds=300)
    _check_account_lockout(email)
    user = db.query(User).filter(func.lower(User.email) == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        _record_failed_login(email)
        write_audit_log(
            db,
            None,
            "LOGIN_FAILED",
            "user",
            email,
            f"Invalid email or password (ip={ip})",
        )
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    _clear_failed_logins(email)
    if user.status != "active":
        raise HTTPException(status_code=403, detail="This account is inactive. Contact hospital admin.")

    if payload.expected_role and user.role.lower() != payload.expected_role.strip().lower():
        raise HTTPException(
            status_code=403,
            detail=f"This account is registered as '{user.role}'. Please use the {user.role.title()} Login tab.",
        )

    token = create_session(db, user)
    set_session_cookie(response, token)
    write_audit_log(db, user.id, "LOGIN_SUCCESS", "user", str(user.id), f"Role={user.role}")

    redirect_map = {
        "patient": "/patient/dashboard",
        "doctor": "/doctor/dashboard",
        "admin": "/admin/dashboard",
    }
    return {
        "session_token": token,
        "user": _user_summary(db, user),
        "redirect_to": redirect_map.get(user.role, "/"),
    }


@portal_router.post("/api/auth/logout")
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    tok = extract_session_token(request)
    revoke_session(db, tok)
    clear_session_cookie(response)
    return {"logged_out": True}


@portal_router.post("/api/auth/forgot-password")
def forgot_password(payload: ForgotPasswordIn, request: Request, db: Session = Depends(get_db)):
    """Generate a CSPRNG 6-digit password reset code (hashed in DB) and email it via SMTP."""
    email = payload.email.strip().lower()
    ip = _client_ip(request)
    _enforce_rate_limit(f"forgot_ip:{ip}", max_requests=15, window_seconds=600)
    _enforce_rate_limit(f"forgot:{ip}:{email}", max_requests=5, window_seconds=600)
    user = db.query(User).filter(func.lower(User.email) == email).first()
    if not user:
        return {
            "sent": True,
            "email_dispatched": False,
            "message": "If an account exists for this email, a 6-digit reset code has been sent.",
        }

    # Invalidate older unused reset codes
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.used == False,  # noqa: E712
    ).update({"used": True})

    code = f"{secrets.randbelow(900000) + 100000}"
    code_hash = hashlib.sha256(code.encode("utf-8")).hexdigest()
    db.add(
        PasswordResetToken(
            user_id=user.id,
            code_hash=code_hash,
            expires_at=utc_now() + timedelta(minutes=15),
            used=False,
            created_at=utc_now(),
        )
    )
    db.commit()

    emailed = _send_reset_email(user.email, user.name, code)
    is_render = os.environ.get("RENDER", "").lower() == "true"
    allow_dev_code = (
        not emailed
        and not is_render
        and os.environ.get("ENABLE_DEV_RESET_CODE", "").lower() == "true"
    )
    write_audit_log(db, user.id, "FORGOT_PASSWORD_REQUEST", "user", str(user.id), f"smtp={emailed}")
    return {
        "sent": True,
        "email_dispatched": emailed,
        "message": (
            f"A 6-digit reset code has been emailed to {user.email}. Valid for 15 minutes."
            if emailed
            else "If an account exists for this email and SMTP is configured, a 6-digit reset code has been sent."
        ),
        "dev_reset_code": code if allow_dev_code else None,
    }


@portal_router.post("/api/auth/reset-password")
def reset_password(payload: ResetPasswordIn, request: Request, db: Session = Depends(get_db)):
    """Verify hashed 6-digit code + expiry, enforce strong password, update bcrypt hash & revoke sessions."""
    email = payload.email.strip().lower()
    _enforce_rate_limit(f"reset:{_client_ip(request)}:{email}", max_requests=5, window_seconds=600)
    _validate_strong_password(payload.new_password)
    user = db.query(User).filter(func.lower(User.email) == email).first()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid email or reset code.")

    code_hash = hashlib.sha256(payload.reset_code.strip().encode("utf-8")).hexdigest()
    token_row = (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.code_hash == code_hash,
            PasswordResetToken.used == False,  # noqa: E712
        )
        .order_by(desc(PasswordResetToken.created_at))
        .first()
    )
    if not token_row or token_row.expires_at < utc_now():
        raise HTTPException(status_code=400, detail="Reset code is invalid or expired.")

    user.password_hash = hash_password(payload.new_password)
    token_row.used = True
    # Revoke all existing sessions for security after password change
    db.query(UserSession).filter(UserSession.user_id == user.id).delete()
    db.commit()
    write_audit_log(db, user.id, "PASSWORD_RESET_SUCCESS", "user", str(user.id))
    return {"reset": True, "message": "Password updated successfully. You can now sign in."}


@portal_router.get("/api/auth/me")
def get_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {"user": _user_summary(db, user)}


# ============================================================
# 2. PATIENT PORTAL (/api/patient/*) — Strict Own-Record Privacy
# ============================================================
@portal_router.get("/api/patient/departments")
def patient_departments(db: Session = Depends(get_db)):
    depts = (
        db.query(Department)
        .filter(Department.status == "active")
        .order_by(Department.department_name.asc())
        .all()
    )
    return [
        {"id": d.id, "department_name": d.department_name, "description": d.description}
        for d in depts
    ]


@portal_router.get("/api/patient/doctors")
def patient_doctors(department_id: Optional[int] = None, db: Session = Depends(get_db)):
    q = db.query(Doctor)
    if department_id:
        q = q.filter(Doctor.department_id == department_id)
    docs = q.order_by(Doctor.name.asc()).all()
    return [
        {
            "id": d.id,
            "name": d.name,
            "department": d.department,
            "department_id": d.department_id,
            "room_number": d.room_number,
            "specialization": d.specialization or d.department,
            "qualification": d.qualification or "MBBS, MD",
            "consultation_duration": d.consultation_duration or int(round(d.avg_consultation_mins or 15)),
            "status": d.status,
        }
        for d in docs
    ]


@portal_router.get("/api/patient/available-slots")
def patient_available_slots(
    doctor_id: int,
    appointment_date: date,
    db: Session = Depends(get_db),
):
    booked = {
        row[0]
        for row in db.query(Appointment.appointment_time)
        .filter(
            Appointment.doctor_id == doctor_id,
            Appointment.appointment_date == appointment_date,
            Appointment.status != "Cancelled",
        )
        .all()
    }
    return {
        "doctor_id": doctor_id,
        "appointment_date": appointment_date.isoformat(),
        "slots": [{"time": s, "available": s not in booked} for s in TIME_SLOTS],
    }


def _queue_snapshot_for_patient(db: Session, appt: Appointment) -> dict[str, Any]:
    q = db.query(OpdQueue).filter(OpdQueue.appointment_id == appt.id).first()
    doc = db.query(Doctor).filter(Doctor.id == appt.doctor_id).first()
    consult_mins = (doc.consultation_duration or int(round(doc.avg_consultation_mins or 15))) if doc else 15

    # Only read aggregate queue counts & serving token number (NEVER other patients' names/info!)
    serving_q = (
        db.query(OpdQueue.token_number)
        .filter(
            OpdQueue.doctor_id == appt.doctor_id,
            OpdQueue.queue_date == appt.appointment_date,
            OpdQueue.queue_status == "Consulting",
        )
        .first()
    )
    currently_serving = _fmt_token(serving_q[0]) if serving_q else "None"

    if not q or appt.status in ("Completed", "Cancelled", "Skipped"):
        ahead = 0
        est_wait = 0
        pos = q.queue_position if q else 0
    elif q.queue_status == "Consulting":
        ahead = 0
        est_wait = 0
        pos = 0
    else:
        ahead = (
            db.query(OpdQueue)
            .filter(
                OpdQueue.doctor_id == appt.doctor_id,
                OpdQueue.queue_date == appt.appointment_date,
                OpdQueue.queue_status == "Waiting",
                OpdQueue.queue_position < q.queue_position,
            )
            .count()
        )
        has_active_consult = 1 if serving_q else 0
        est_wait = (ahead + has_active_consult) * consult_mins
        pos = q.queue_position

    return {
        "id": appt.id,
        "token_number": appt.token_number,
        "token_label": _fmt_token(appt.token_number),
        "doctor_id": appt.doctor_id,
        "doctor_name": doc.name if doc else "Doctor",
        "department": doc.department if doc else "",
        "room_number": doc.room_number if doc else "",
        "appointment_date": appt.appointment_date.isoformat(),
        "appointment_time": appt.appointment_time,
        "status": appt.status,
        "reason": appt.reason or "",
        "queue_position": pos,
        "patients_ahead": ahead,
        "currently_serving": currently_serving,
        "estimated_wait_mins": est_wait,
    }


@portal_router.get("/api/patient/dashboard")
def patient_dashboard(user: User = Depends(require_roles("patient")), db: Session = Depends(get_db)):
    pat = _get_patient_for_user(db, user)
    today = date.today()
    upcoming = (
        db.query(Appointment)
        .filter(
            Appointment.patient_id == pat.id,
            Appointment.appointment_date >= today,
            Appointment.status.in_(["Waiting", "Consulting", "Skipped"]),
        )
        .order_by(Appointment.appointment_date.asc(), Appointment.token_number.asc())
        .first()
    )
    total_visits = db.query(Appointment).filter(Appointment.patient_id == pat.id).count()
    unread = (
        db.query(Notification)
        .filter(Notification.user_id == user.id, Notification.is_read == False)  # noqa: E712
        .count()
    )
    return {
        "patient": {
            "id": pat.id,
            "name": user.name,
            "patient_code": pat.patient_code,
            "email": user.email,
            "phone": user.phone,
        },
        "upcoming_appointment": _queue_snapshot_for_patient(db, upcoming) if upcoming else None,
        "total_appointments": total_visits,
        "unread_notifications": unread,
    }


@portal_router.post("/api/patient/appointments", status_code=201)
def book_patient_appointment(
    payload: BookAppointmentIn,
    user: User = Depends(require_roles("patient")),
    db: Session = Depends(get_db),
):
    """Transaction-safe appointment booking with unique token per (doctor, date)."""
    pat = _get_patient_for_user(db, user)
    doc = db.query(Doctor).filter(Doctor.id == payload.doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Selected doctor not found.")

    try:
        _begin_write_lock(db)
        # Lock existing rows for this doctor+date on MySQL to prevent duplicate token race conditions
        existing_q = db.query(Appointment.token_number).filter(
            Appointment.doctor_id == doc.id,
            Appointment.appointment_date == payload.appointment_date,
        )
        if IS_MYSQL:
            existing_q = existing_q.with_for_update()
        existing_tokens = [r[0] for r in existing_q.all()]
        next_token = (max(existing_tokens) + 1) if existing_tokens else 1

        # Prevent double-booking exact same doctor+date+time slot
        slot_taken = (
            db.query(Appointment)
            .filter(
                Appointment.doctor_id == doc.id,
                Appointment.appointment_date == payload.appointment_date,
                Appointment.appointment_time == payload.appointment_time,
                Appointment.status != "Cancelled",
            )
            .first()
        )
        if slot_taken:
            db.rollback()
            raise HTTPException(
                status_code=409,
                detail=f"Time slot {payload.appointment_time} is already booked. Please select another slot.",
            )

        waiting_count = (
            db.query(OpdQueue)
            .filter(
                OpdQueue.doctor_id == doc.id,
                OpdQueue.queue_date == payload.appointment_date,
                OpdQueue.queue_status == "Waiting",
            )
            .count()
        )

        appt = Appointment(
            patient_id=pat.id,
            doctor_id=doc.id,
            department_id=doc.department_id,
            appointment_date=payload.appointment_date,
            appointment_time=payload.appointment_time,
            token_number=next_token,
            status="Waiting",
            reason=(payload.reason or "").strip(),
            created_at=utc_now(),
        )
        db.add(appt)
        db.flush()

        db.add(
            OpdQueue(
                appointment_id=appt.id,
                doctor_id=doc.id,
                patient_id=pat.id,
                queue_date=payload.appointment_date,
                token_number=next_token,
                queue_position=waiting_count + 1,
                queue_status="Waiting",
                updated_at=utc_now(),
            )
        )
        db.commit()
        db.refresh(appt)
    except HTTPException:
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Booking failed: {exc}")

    write_audit_log(db, user.id, "BOOK_APPOINTMENT", "appointment", str(appt.id), f"Token={_fmt_token(appt.token_number)}")
    create_notification(
        db,
        user.id,
        f"Appointment Booked — {_fmt_token(appt.token_number)}",
        f"Booked with {doc.name} ({doc.department}) on {payload.appointment_date} at {payload.appointment_time}.",
    )
    return _queue_snapshot_for_patient(db, appt)


@portal_router.get("/api/patient/appointments")
def patient_appointments(user: User = Depends(require_roles("patient")), db: Session = Depends(get_db)):
    pat = _get_patient_for_user(db, user)
    appts = (
        db.query(Appointment)
        .filter(Appointment.patient_id == pat.id)
        .order_by(desc(Appointment.appointment_date), desc(Appointment.id))
        .all()
    )
    return [_queue_snapshot_for_patient(db, a) for a in appts]


@portal_router.delete("/api/patient/appointments/{appointment_id}")
def cancel_own_appointment(
    appointment_id: int,
    user: User = Depends(require_roles("patient")),
    db: Session = Depends(get_db),
):
    pat = _get_patient_for_user(db, user)
    appt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found.")
    if appt.patient_id != pat.id:
        raise HTTPException(status_code=403, detail="You can only cancel your own appointments.")

    appt.status = "Cancelled"
    q = db.query(OpdQueue).filter(OpdQueue.appointment_id == appt.id).first()
    if q:
        q.queue_status = "Cancelled"
        _recompute_queue_positions(db, appt.doctor_id, appt.appointment_date)
    db.commit()
    write_audit_log(db, user.id, "CANCEL_APPOINTMENT", "appointment", str(appt.id))
    return {"cancelled": True}


@portal_router.get("/api/patient/queue/live")
def patient_live_queue(user: User = Depends(require_roles("patient")), db: Session = Depends(get_db)):
    pat = _get_patient_for_user(db, user)
    active = (
        db.query(Appointment)
        .filter(
            Appointment.patient_id == pat.id,
            Appointment.status.in_(["Waiting", "Consulting", "Skipped"]),
        )
        .order_by(Appointment.appointment_date.asc(), Appointment.token_number.asc())
        .all()
    )
    return [_queue_snapshot_for_patient(db, a) for a in active]


@portal_router.get("/api/patient/history")
def patient_history(user: User = Depends(require_roles("patient")), db: Session = Depends(get_db)):
    pat = _get_patient_for_user(db, user)
    consults = (
        db.query(Consultation)
        .options(joinedload(Consultation.prescriptions))
        .filter(Consultation.patient_id == pat.id)
        .order_by(desc(Consultation.created_at))
        .all()
    )
    out = []
    for c in consults:
        doc = db.query(Doctor).filter(Doctor.id == c.doctor_id).first()
        out.append(
            {
                "id": c.id,
                "doctor_name": doc.name if doc else "Doctor",
                "department": doc.department if doc else "",
                "symptoms": c.symptoms,
                "diagnosis": c.diagnosis,
                "consultation_notes": c.consultation_notes,
                "follow_up_date": c.follow_up_date.isoformat() if c.follow_up_date else None,
                "created_at": c.created_at.isoformat(),
                "prescriptions": [
                    {
                        "medicine_name": p.medicine_name,
                        "dosage": p.dosage,
                        "frequency": p.frequency,
                        "duration": p.duration,
                        "instructions": p.instructions,
                    }
                    for p in c.prescriptions
                ],
            }
        )
    return out


@portal_router.get("/api/patient/profile")
def get_patient_profile(user: User = Depends(require_roles("patient")), db: Session = Depends(get_db)):
    pat = _get_patient_for_user(db, user)
    return {
        "name": user.name,
        "email": user.email,
        "phone": user.phone or "",
        "patient_code": pat.patient_code,
        "date_of_birth": pat.date_of_birth.isoformat() if pat.date_of_birth else "",
        "gender": pat.gender or "",
        "address": pat.address or "",
        "allergies": pat.allergies or "",
        "medical_history": pat.medical_history or "",
        "current_medications": pat.current_medications or "",
    }


@portal_router.put("/api/patient/profile")
def update_patient_profile(
    payload: ProfileUpdateIn,
    user: User = Depends(require_roles("patient")),
    db: Session = Depends(get_db),
):
    pat = _get_patient_for_user(db, user)
    if payload.name:
        user.name = payload.name.strip()
    if payload.phone is not None:
        user.phone = payload.phone.strip()
    if payload.address is not None:
        pat.address = payload.address.strip()
    if payload.gender is not None:
        pat.gender = payload.gender.strip()
    if payload.date_of_birth is not None:
        pat.date_of_birth = payload.date_of_birth
    if payload.allergies is not None:
        pat.allergies = payload.allergies.strip()
    db.commit()
    return get_patient_profile(user, db)


@portal_router.get("/api/patient/notifications")
def patient_notifications(user: User = Depends(require_roles("patient")), db: Session = Depends(get_db)):
    rows = (
        db.query(Notification)
        .filter(Notification.user_id == user.id)
        .order_by(desc(Notification.created_at))
        .limit(30)
        .all()
    )
    return [
        {
            "id": n.id,
            "title": n.title,
            "message": n.message,
            "is_read": n.is_read,
            "created_at": n.created_at.isoformat(),
        }
        for n in rows
    ]


@portal_router.post("/api/patient/notifications/{notif_id}/read")
def mark_notification_read(
    notif_id: int,
    user: User = Depends(require_roles("patient")),
    db: Session = Depends(get_db),
):
    n = db.query(Notification).filter(Notification.id == notif_id, Notification.user_id == user.id).first()
    if n:
        n.is_read = True
        db.commit()
    return {"ok": True}


# ============================================================
# 3. DOCTOR PORTAL (/api/doctor/*) — Assigned Patients & Safe Queue Tx
# ============================================================
@portal_router.get("/api/doctor/dashboard")
def doctor_dashboard(user: User = Depends(require_roles("doctor")), db: Session = Depends(get_db)):
    doc = _get_doctor_for_user(db, user)
    today = date.today()
    appts = (
        db.query(Appointment)
        .filter(Appointment.doctor_id == doc.id, Appointment.appointment_date == today)
        .all()
    )
    return {
        "doctor": {
            "id": doc.id,
            "name": doc.name,
            "doctor_code": doc.doctor_code,
            "department": doc.department,
            "room_number": doc.room_number,
            "qualification": doc.qualification,
            "consultation_duration": doc.consultation_duration,
            "status": doc.status,
        },
        "stats": {
            "total_today": len(appts),
            "waiting": sum(1 for a in appts if a.status == "Waiting"),
            "consulting": sum(1 for a in appts if a.status == "Consulting"),
            "completed": sum(1 for a in appts if a.status == "Completed"),
            "cancelled": sum(1 for a in appts if a.status == "Cancelled"),
            "skipped": sum(1 for a in appts if a.status == "Skipped"),
        },
    }


@portal_router.get("/api/doctor/queue")
def doctor_queue(
    status: Optional[str] = None,
    search: Optional[str] = None,
    queue_date: Optional[date] = None,
    user: User = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    doc = _get_doctor_for_user(db, user)
    target_date = queue_date or date.today()
    q = (
        db.query(OpdQueue, Appointment, Patient, User)
        .join(Appointment, OpdQueue.appointment_id == Appointment.id)
        .join(Patient, OpdQueue.patient_id == Patient.id)
        .join(User, Patient.user_id == User.id)
        .filter(OpdQueue.doctor_id == doc.id, OpdQueue.queue_date == target_date)
    )
    if status and status != "All":
        q = q.filter(OpdQueue.queue_status == status)
    rows = q.order_by(OpdQueue.queue_position.asc(), OpdQueue.token_number.asc()).all()

    consult_mins = doc.consultation_duration or 15
    items = []
    for qe, appt, pat, pu in rows:
        if search:
            term = search.strip().lower()
            if term not in pu.name.lower() and term not in pat.patient_code.lower() and term not in _fmt_token(appt.token_number).lower():
                continue
        wait_dur = 0 if qe.queue_status in ("Consulting", "Completed", "Cancelled") else max(0, (qe.queue_position - 1) * consult_mins)
        items.append(
            {
                "appointment_id": appt.id,
                "queue_id": qe.id,
                "token_number": appt.token_number,
                "token_label": _fmt_token(appt.token_number),
                "patient_db_id": pat.id,
                "patient_code": pat.patient_code,
                "patient_name": pu.name,
                "age": _calc_age(pat.date_of_birth),
                "gender": pat.gender or "—",
                "appointment_time": appt.appointment_time,
                "queue_position": qe.queue_position,
                "waiting_duration_mins": wait_dur,
                "status": qe.queue_status,
                "reason": appt.reason or "",
            }
        )
    return items


@portal_router.post("/api/doctor/queue/call-next")
def doctor_call_next(user: User = Depends(require_roles("doctor")), db: Session = Depends(get_db)):
    """Atomic, race-safe CALL NEXT PATIENT using transaction locking."""
    doc = _get_doctor_for_user(db, user)
    today = date.today()
    try:
        _begin_write_lock(db)

        active_q = db.query(OpdQueue).filter(
            OpdQueue.doctor_id == doc.id,
            OpdQueue.queue_date == today,
            OpdQueue.queue_status == "Consulting",
        )
        if IS_MYSQL:
            active_q = active_q.with_for_update()
        if active_q.first():
            db.rollback()
            raise HTTPException(
                status_code=409,
                detail="A consultation is already active. Complete or cancel it before calling the next patient.",
            )

        next_q = (
            db.query(OpdQueue)
            .filter(
                OpdQueue.doctor_id == doc.id,
                OpdQueue.queue_date == today,
                OpdQueue.queue_status == "Waiting",
            )
            .order_by(OpdQueue.queue_position.asc(), OpdQueue.token_number.asc())
        )
        if IS_MYSQL:
            next_q = next_q.with_for_update()
        entry = next_q.first()
        if not entry:
            db.rollback()
            raise HTTPException(status_code=404, detail="No waiting patients in today's queue.")

        appt = db.query(Appointment).filter(Appointment.id == entry.appointment_id).first()
        pat = db.query(Patient).filter(Patient.id == entry.patient_id).first()
        now = utc_now()
        entry.queue_status = "Consulting"
        entry.called_at = now
        entry.started_at = now
        if appt:
            appt.status = "Consulting"
        _recompute_queue_positions(db, doc.id, today)
        db.commit()
    except HTTPException:
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Could not call next patient: {exc}")

    if pat and pat.user_id:
        create_notification(
            db,
            pat.user_id,
            f"It's Your Turn — {_fmt_token(entry.token_number)}",
            f"{doc.name} is ready for your consultation in {doc.room_number}. Please proceed inside.",
        )
    write_audit_log(db, user.id, "CALL_NEXT_PATIENT", "appointment", str(entry.appointment_id), f"Token={_fmt_token(entry.token_number)}")
    return {"called_token": _fmt_token(entry.token_number), "appointment_id": entry.appointment_id}


def _transition_doctor_queue(
    db: Session,
    user: User,
    appointment_id: int,
    new_status: str,
    audit_action: str,
) -> dict[str, Any]:
    doc = _get_doctor_for_user(db, user)
    appt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found.")
    if appt.doctor_id != doc.id:
        raise HTTPException(status_code=403, detail="Not authorized for this doctor's appointment.")

    entry = db.query(OpdQueue).filter(OpdQueue.appointment_id == appt.id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Queue entry missing.")

    try:
        _begin_write_lock(db)
        if new_status == "Consulting":
            conflict = (
                db.query(OpdQueue)
                .filter(
                    OpdQueue.doctor_id == doc.id,
                    OpdQueue.queue_date == appt.appointment_date,
                    OpdQueue.queue_status == "Consulting",
                    OpdQueue.appointment_id != appt.id,
                )
                .first()
            )
            if conflict:
                db.rollback()
                raise HTTPException(
                    status_code=409,
                    detail="Another patient is currently consulting. Complete it first.",
                )
            entry.started_at = entry.started_at or utc_now()
            entry.called_at = entry.called_at or utc_now()
        elif new_status == "Completed":
            entry.completed_at = utc_now()
        elif new_status == "Skipped":
            max_pos = (
                db.query(func.max(OpdQueue.queue_position))
                .filter(OpdQueue.doctor_id == doc.id, OpdQueue.queue_date == appt.appointment_date)
                .scalar()
                or 1
            )
            entry.queue_position = max_pos + 1

        entry.queue_status = new_status
        appt.status = new_status
        _recompute_queue_positions(db, doc.id, appt.appointment_date)
        db.commit()
    except HTTPException:
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(exc))

    pat = db.query(Patient).filter(Patient.id == appt.patient_id).first()
    if pat and pat.user_id:
        msg_map = {
            "Consulting": f"{doc.name} has started your consultation ({_fmt_token(appt.token_number)}).",
            "Completed": f"Your consultation with {doc.name} is complete. View diagnosis & prescription in Appointment History.",
            "Skipped": f"Token {_fmt_token(appt.token_number)} was temporarily skipped. Please check in at the desk.",
            "Cancelled": f"Your appointment ({_fmt_token(appt.token_number)}) with {doc.name} was cancelled.",
        }
        create_notification(db, pat.user_id, f"Queue Update — {new_status}", msg_map.get(new_status, new_status))
    write_audit_log(db, user.id, audit_action, "appointment", str(appt.id), f"Status={new_status}")
    return {"appointment_id": appt.id, "status": new_status}


@portal_router.post("/api/doctor/queue/{appointment_id}/start")
def doctor_start_consult(appointment_id: int, user: User = Depends(require_roles("doctor")), db: Session = Depends(get_db)):
    return _transition_doctor_queue(db, user, appointment_id, "Consulting", "START_CONSULTATION")


@portal_router.post("/api/doctor/queue/{appointment_id}/complete")
def doctor_complete_consult(appointment_id: int, user: User = Depends(require_roles("doctor")), db: Session = Depends(get_db)):
    return _transition_doctor_queue(db, user, appointment_id, "Completed", "COMPLETE_CONSULTATION")


@portal_router.post("/api/doctor/queue/{appointment_id}/skip")
def doctor_skip_patient(appointment_id: int, user: User = Depends(require_roles("doctor")), db: Session = Depends(get_db)):
    return _transition_doctor_queue(db, user, appointment_id, "Skipped", "SKIP_PATIENT")


@portal_router.post("/api/doctor/queue/{appointment_id}/cancel")
def doctor_cancel_appt(appointment_id: int, user: User = Depends(require_roles("doctor")), db: Session = Depends(get_db)):
    return _transition_doctor_queue(db, user, appointment_id, "Cancelled", "CANCEL_APPOINTMENT")


@portal_router.get("/api/doctor/patients")
def doctor_assigned_patients(user: User = Depends(require_roles("doctor")), db: Session = Depends(get_db)):
    doc = _get_doctor_for_user(db, user)
    patient_ids = [
        r[0]
        for r in db.query(Appointment.patient_id).filter(Appointment.doctor_id == doc.id).distinct().all()
    ]
    if not patient_ids:
        return []
    patients = (
        db.query(Patient, User)
        .join(User, Patient.user_id == User.id)
        .filter(Patient.id.in_(patient_ids))
        .all()
    )
    return [
        {
            "id": p.id,
            "patient_code": p.patient_code,
            "name": u.name,
            "age": _calc_age(p.date_of_birth),
            "gender": p.gender or "—",
            "phone": u.phone or "—",
            "allergies": p.allergies or "None reported",
        }
        for p, u in patients
    ]


@portal_router.get("/api/doctor/patients/{patient_id}")
def doctor_patient_detail(
    patient_id: int,
    user: User = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    doc = _get_doctor_for_user(db, user)
    has_rel = (
        db.query(Appointment)
        .filter(Appointment.doctor_id == doc.id, Appointment.patient_id == patient_id)
        .first()
    )
    if not has_rel:
        raise HTTPException(
            status_code=403,
            detail="Unauthorized: this patient is not assigned to you.",
        )

    pat = db.query(Patient).filter(Patient.id == patient_id).first()
    pu = db.query(User).filter(User.id == pat.user_id).first() if pat else None
    if not pat or not pu:
        raise HTTPException(status_code=404, detail="Patient not found.")

    write_audit_log(db, user.id, "VIEW_PATIENT_RECORD", "patient", str(patient_id), f"Viewed {pat.patient_code}")

    appts = (
        db.query(Appointment)
        .filter(Appointment.patient_id == pat.id)
        .order_by(desc(Appointment.appointment_date))
        .all()
    )
    consults = (
        db.query(Consultation)
        .options(joinedload(Consultation.prescriptions))
        .filter(Consultation.patient_id == pat.id)
        .order_by(desc(Consultation.created_at))
        .all()
    )
    records = (
        db.query(MedicalRecord)
        .filter(MedicalRecord.patient_id == pat.id)
        .order_by(desc(MedicalRecord.created_at))
        .all()
    )

    return {
        "patient": {
            "id": pat.id,
            "patient_code": pat.patient_code,
            "name": pu.name,
            "age": _calc_age(pat.date_of_birth),
            "gender": pat.gender or "—",
            "phone": pu.phone or "—",
            "email": pu.email,
            "address": pat.address or "",
            "allergies": pat.allergies or "None reported",
            "medical_history": pat.medical_history or "None recorded",
            "current_medications": pat.current_medications or "None recorded",
        },
        "appointments": [
            {
                "id": a.id,
                "date": a.appointment_date.isoformat(),
                "time": a.appointment_time,
                "token": _fmt_token(a.token_number),
                "status": a.status,
                "reason": a.reason or "",
            }
            for a in appts
        ],
        "consultations": [
            {
                "id": c.id,
                "symptoms": c.symptoms,
                "diagnosis": c.diagnosis,
                "consultation_notes": c.consultation_notes,
                "follow_up_date": c.follow_up_date.isoformat() if c.follow_up_date else None,
                "created_at": c.created_at.isoformat(),
                "prescriptions": [
                    {
                        "medicine_name": pr.medicine_name,
                        "dosage": pr.dosage,
                        "frequency": pr.frequency,
                        "duration": pr.duration,
                        "instructions": pr.instructions,
                    }
                    for pr in c.prescriptions
                ],
            }
            for c in consults
        ],
        "medical_records": [
            {"id": r.id, "record_type": r.record_type, "description": r.description, "created_at": r.created_at.isoformat()}
            for r in records
        ],
    }


@portal_router.post("/api/doctor/consultations", status_code=201)
def save_consultation(
    payload: ConsultationIn,
    user: User = Depends(require_roles("doctor")),
    db: Session = Depends(get_db),
):
    """Append-only historical consultation + multi-medicine prescriptions."""
    doc = _get_doctor_for_user(db, user)
    appt = db.query(Appointment).filter(Appointment.id == payload.appointment_id).first()
    if not appt or appt.doctor_id != doc.id:
        raise HTTPException(status_code=403, detail="Unauthorized appointment for consultation.")

    consult = Consultation(
        appointment_id=appt.id,
        patient_id=appt.patient_id,
        doctor_id=doc.id,
        symptoms=payload.symptoms.strip(),
        diagnosis=payload.diagnosis.strip(),
        consultation_notes=(payload.consultation_notes or "").strip(),
        follow_up_date=payload.follow_up_date,
        created_at=utc_now(),
    )
    db.add(consult)
    db.flush()

    for m in payload.medicines:
        db.add(
            Prescription(
                consultation_id=consult.id,
                patient_id=appt.patient_id,
                doctor_id=doc.id,
                medicine_name=m.medicine_name.strip(),
                dosage=m.dosage.strip(),
                frequency=m.frequency.strip(),
                duration=m.duration.strip(),
                instructions=(m.instructions or "").strip(),
                created_at=utc_now(),
            )
        )

    db.add(
        MedicalRecord(
            patient_id=appt.patient_id,
            record_type="Diagnosis",
            description=f"{payload.diagnosis.strip()} — noted by {doc.name}.",
            created_at=utc_now(),
        )
    )

    appt.status = "Completed"
    qe = db.query(OpdQueue).filter(OpdQueue.appointment_id == appt.id).first()
    if qe:
        qe.queue_status = "Completed"
        qe.completed_at = utc_now()
        _recompute_queue_positions(db, doc.id, appt.appointment_date)

    db.commit()
    db.refresh(consult)

    pat = db.query(Patient).filter(Patient.id == appt.patient_id).first()
    if pat and pat.user_id:
        create_notification(
            db,
            pat.user_id,
            f"Prescription Ready — {doc.name}",
            f"Your consultation summary ({payload.diagnosis}) and {len(payload.medicines)} medicine(s) are now available in your Appointment History.",
        )
    write_audit_log(db, user.id, "SAVE_CONSULTATION", "consultation", str(consult.id), f"Rx count={len(payload.medicines)}")
    return {"consultation_id": consult.id, "prescriptions_saved": len(payload.medicines)}


@portal_router.get("/api/doctor/consultations")
def doctor_consultations(user: User = Depends(require_roles("doctor")), db: Session = Depends(get_db)):
    doc = _get_doctor_for_user(db, user)
    rows = (
        db.query(Consultation, Patient, User)
        .join(Patient, Consultation.patient_id == Patient.id)
        .join(User, Patient.user_id == User.id)
        .filter(Consultation.doctor_id == doc.id)
        .order_by(desc(Consultation.created_at))
        .limit(50)
        .all()
    )
    return [
        {
            "id": c.id,
            "patient_code": p.patient_code,
            "patient_name": u.name,
            "symptoms": c.symptoms,
            "diagnosis": c.diagnosis,
            "follow_up_date": c.follow_up_date.isoformat() if c.follow_up_date else None,
            "created_at": c.created_at.isoformat(),
        }
        for c, p, u in rows
    ]


@portal_router.get("/api/doctor/prescriptions")
def doctor_prescriptions(user: User = Depends(require_roles("doctor")), db: Session = Depends(get_db)):
    doc = _get_doctor_for_user(db, user)
    rows = (
        db.query(Prescription, Patient, User)
        .join(Patient, Prescription.patient_id == Patient.id)
        .join(User, Patient.user_id == User.id)
        .filter(Prescription.doctor_id == doc.id)
        .order_by(desc(Prescription.created_at))
        .limit(60)
        .all()
    )
    return [
        {
            "id": pr.id,
            "patient_code": p.patient_code,
            "patient_name": u.name,
            "medicine_name": pr.medicine_name,
            "dosage": pr.dosage,
            "frequency": pr.frequency,
            "duration": pr.duration,
            "created_at": pr.created_at.isoformat(),
        }
        for pr, p, u in rows
    ]


# ============================================================
# 4. ADMIN PORTAL (/api/portal-admin/*) — Strictly Admin Only
# ============================================================
@portal_router.get("/api/portal-admin/overview")
def admin_portal_overview(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    today = date.today()
    return {
        "counts": {
            "users": db.query(User).count(),
            "patients": db.query(Patient).count(),
            "doctors": db.query(Doctor).count(),
            "departments": db.query(Department).count(),
            "appointments_today": db.query(Appointment).filter(Appointment.appointment_date == today).count(),
            "waiting_today": db.query(OpdQueue).filter(OpdQueue.queue_date == today, OpdQueue.queue_status == "Waiting").count(),
            "consultations": db.query(Consultation).count(),
        },
        "db_engine": "MySQL 8.0 (InnoDB)" if IS_MYSQL else "SQLite (MySQL-ready migration included)",
    }


@portal_router.get("/api/portal-admin/patients")
def admin_list_patients(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    rows = (
        db.query(Patient, User)
        .join(User, Patient.user_id == User.id)
        .order_by(desc(Patient.id))
        .all()
    )
    return [
        {
            "id": p.id,
            "user_id": u.id,
            "patient_code": p.patient_code,
            "name": u.name,
            "email": u.email,
            "phone": u.phone or "",
            "gender": p.gender or "",
            "address": p.address or "",
            "allergies": p.allergies or "",
            "status": u.status,
        }
        for p, u in rows
    ]


@portal_router.post("/api/portal-admin/patients", status_code=201)
def admin_create_patient(
    payload: AdminCreatePatientIn,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    email = payload.email.strip().lower()
    if db.query(User).filter(func.lower(User.email) == email).first():
        raise HTTPException(status_code=409, detail="Email already registered.")
    u = User(
        name=payload.name.strip(),
        email=email,
        phone=payload.phone.strip(),
        password_hash=hash_password(payload.password),
        role="patient",
        status="active",
    )
    db.add(u)
    db.flush()
    p = Patient(
        user_id=u.id,
        patient_code=_next_patient_code(db),
        date_of_birth=payload.date_of_birth,
        gender=payload.gender,
        address=payload.address,
        allergies=payload.allergies,
    )
    db.add(p)
    db.commit()
    write_audit_log(db, user.id, "ADMIN_CREATE_PATIENT", "patient", str(p.id), p.patient_code)
    return {"id": p.id, "patient_code": p.patient_code, "name": u.name}


@portal_router.put("/api/portal-admin/patients/{patient_id}")
def admin_update_patient(
    patient_id: int,
    payload: AdminUpdatePatientIn,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    p = db.query(Patient).filter(Patient.id == patient_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Patient not found.")
    u = db.query(User).filter(User.id == p.user_id).first()
    if u and payload.name:
        u.name = payload.name.strip()
    if u and payload.phone is not None:
        u.phone = payload.phone.strip()
    for f in ("address", "gender", "allergies", "medical_history"):
        v = getattr(payload, f)
        if v is not None:
            setattr(p, f, v)
    db.commit()
    write_audit_log(db, user.id, "ADMIN_UPDATE_PATIENT", "patient", str(patient_id))
    return {"updated": True}


@portal_router.get("/api/portal-admin/doctors")
def admin_list_doctors(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    docs = db.query(Doctor).order_by(Doctor.id.asc()).all()
    out = []
    for d in docs:
        u = db.query(User).filter(User.id == d.user_id).first() if d.user_id else None
        out.append(
            {
                "id": d.id,
                "doctor_code": d.doctor_code,
                "name": d.name,
                "email": u.email if u else "—",
                "department": d.department,
                "department_id": d.department_id,
                "room_number": d.room_number,
                "specialization": d.specialization,
                "qualification": d.qualification,
                "consultation_duration": d.consultation_duration,
                "status": d.status,
            }
        )
    return out


@portal_router.post("/api/portal-admin/doctors", status_code=201)
def admin_create_doctor(
    payload: AdminCreateDoctorIn,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    dept = db.query(Department).filter(Department.id == payload.department_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
    email = payload.email.strip().lower()
    if db.query(User).filter(func.lower(User.email) == email).first():
        raise HTTPException(status_code=409, detail="Email already registered.")

    u = User(
        name=payload.name.strip(),
        email=email,
        phone=payload.phone.strip(),
        password_hash=hash_password(payload.password),
        role="doctor",
        status="active",
    )
    db.add(u)
    db.flush()

    doc = Doctor(
        name=payload.name.strip(),
        department=dept.department_name,
        department_id=dept.id,
        room_number=payload.room_number.strip(),
        avg_consultation_mins=float(payload.consultation_duration),
        consultation_duration=payload.consultation_duration,
        specialization=payload.specialization or dept.department_name,
        qualification=payload.qualification,
        doctor_code=_next_doctor_code(db),
        user_id=u.id,
        status="Available",
    )
    db.add(doc)
    db.commit()
    write_audit_log(db, user.id, "ADMIN_CREATE_DOCTOR", "doctor", str(doc.id), doc.doctor_code)
    return {"id": doc.id, "doctor_code": doc.doctor_code, "name": doc.name, "email": email}


@portal_router.get("/api/portal-admin/departments")
def admin_list_departments(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    depts = db.query(Department).order_by(Department.department_name.asc()).all()
    return [
        {
            "id": d.id,
            "department_name": d.department_name,
            "description": d.description or "",
            "status": d.status,
            "doctor_count": db.query(Doctor).filter(Doctor.department_id == d.id).count(),
        }
        for d in depts
    ]


@portal_router.post("/api/portal-admin/departments", status_code=201)
def admin_create_department(
    payload: AdminDepartmentIn,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    if db.query(Department).filter(func.lower(Department.department_name) == payload.department_name.strip().lower()).first():
        raise HTTPException(status_code=409, detail="Department already exists.")
    dept = Department(
        department_name=payload.department_name.strip(),
        description=(payload.description or "").strip(),
        status=payload.status,
    )
    db.add(dept)
    db.commit()
    write_audit_log(db, user.id, "ADMIN_CREATE_DEPT", "department", str(dept.id), dept.department_name)
    return {"id": dept.id, "department_name": dept.department_name}


@portal_router.get("/api/portal-admin/appointments")
def admin_list_appointments(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    rows = (
        db.query(Appointment, Patient, User, Doctor)
        .join(Patient, Appointment.patient_id == Patient.id)
        .join(User, Patient.user_id == User.id)
        .join(Doctor, Appointment.doctor_id == Doctor.id)
        .order_by(desc(Appointment.appointment_date), desc(Appointment.id))
        .limit(100)
        .all()
    )
    return [
        {
            "id": a.id,
            "token_label": _fmt_token(a.token_number),
            "patient_code": p.patient_code,
            "patient_name": u.name,
            "doctor_name": d.name,
            "department": d.department,
            "date": a.appointment_date.isoformat(),
            "time": a.appointment_time,
            "status": a.status,
        }
        for a, p, u, d in rows
    ]


@portal_router.get("/api/portal-admin/users")
def admin_list_users(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    users = db.query(User).order_by(desc(User.id)).all()
    return [
        {
            "id": u.id,
            "name": u.name,
            "email": u.email,
            "phone": u.phone or "",
            "role": u.role,
            "status": u.status,
            "created_at": u.created_at.isoformat(),
        }
        for u in users
    ]


@portal_router.put("/api/portal-admin/users/{target_user_id}")
def admin_update_user(
    target_user_id: int,
    payload: AdminUpdateUserIn,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == target_user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    if payload.role in ("patient", "doctor", "admin"):
        if target.id == user.id and payload.role != target.role:
            raise HTTPException(status_code=400, detail="You cannot change your own role.")
        role_changed = payload.role != target.role
        target.role = payload.role
    else:
        role_changed = False

    if payload.status in ("active", "inactive"):
        if target.id == user.id and payload.status == "inactive":
            raise HTTPException(status_code=400, detail="You cannot deactivate your own admin account.")
        status_changed = payload.status != target.status
        target.status = payload.status
    else:
        status_changed = False

    if role_changed or status_changed:
        # Immediately revoke all active sessions on privilege or account status change
        db.query(UserSession).filter(UserSession.user_id == target.id).delete()
    db.commit()
    write_audit_log(db, user.id, "ADMIN_UPDATE_USER", "user", str(target_user_id), f"role={target.role} status={target.status}")
    return {"updated": True}


@portal_router.get("/api/portal-admin/audit-logs")
def admin_audit_logs(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    rows = db.query(AuditLog).order_by(desc(AuditLog.created_at)).limit(80).all()
    return [
        {
            "id": r.id,
            "user_id": r.user_id,
            "action": r.action,
            "entity_type": r.entity_type,
            "entity_id": r.entity_id,
            "details": r.details,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]
