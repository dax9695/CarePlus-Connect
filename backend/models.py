"""SQLAlchemy ORM models for CarePlus Connect 3-Portal Hospital OPD System.

Preserves all existing tables (`doctors`, `opd_tokens`, `diagnostic_stations`,
`lab_reports`, `patient_alerts`, `lab_report_summaries`) and adds normalized
InnoDB-compatible relational tables for RBAC authentication, Patient/Doctor/Admin
portals, safe OPD queue transactions, consultations, prescriptions, medical
records, notifications, and audit logs.
"""

from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from database import Base

MYSQL_INNODB = {"mysql_engine": "InnoDB", "mysql_charset": "utf8mb4"}


def utc_now() -> datetime:
    """Return naive UTC timestamp for consistent MySQL/SQLite storage."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


# ============================================================
# 1. AUTHENTICATION, RBAC & SESSIONS
# ============================================================
class User(Base):
    __tablename__ = "users"
    __table_args__ = MYSQL_INNODB

    id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(160), nullable=False, unique=True, index=True)
    phone = Column(String(30), nullable=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, index=True)  # patient | doctor | admin
    status = Column(String(20), nullable=False, default="active")  # active | inactive
    created_at = Column(DateTime, nullable=False, default=utc_now)
    updated_at = Column(DateTime, nullable=False, default=utc_now, onupdate=utc_now)

    patient_profile = relationship("Patient", back_populates="user", uselist=False)
    doctor_profile = relationship("Doctor", back_populates="user", uselist=False)


class UserSession(Base):
    __tablename__ = "user_sessions"
    __table_args__ = MYSQL_INNODB

    id = Column(Integer, primary_key=True, autoincrement=True)
    token_hash = Column(String(64), nullable=False, unique=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(20), nullable=False)
    expires_at = Column(DateTime, nullable=False, index=True)
    created_at = Column(DateTime, nullable=False, default=utc_now)


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"
    __table_args__ = MYSQL_INNODB

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    code_hash = Column(String(64), nullable=False, index=True)
    expires_at = Column(DateTime, nullable=False, index=True)
    used = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, nullable=False, default=utc_now)


# ============================================================
# 2. DEPARTMENTS, PATIENTS & DOCTORS (preserving existing doctors table)
# ============================================================
class Department(Base):
    __tablename__ = "departments"
    __table_args__ = MYSQL_INNODB

    id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    department_name = Column(String(80), nullable=False, unique=True, index=True)
    description = Column(String(255), nullable=True)
    status = Column(String(20), nullable=False, default="active")


class Patient(Base):
    __tablename__ = "patients"
    __table_args__ = MYSQL_INNODB

    id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, unique=True, index=True)
    patient_code = Column(String(30), nullable=False, unique=True, index=True)  # e.g., PAT-1001
    date_of_birth = Column(Date, nullable=True)
    gender = Column(String(20), nullable=True)
    address = Column(String(255), nullable=True)
    allergies = Column(Text, nullable=True)
    medical_history = Column(Text, nullable=True)
    current_medications = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=utc_now)

    user = relationship("User", back_populates="patient_profile")


class Doctor(Base):
    __tablename__ = "doctors"
    __table_args__ = MYSQL_INNODB

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(120), nullable=False, index=True)
    department = Column(String(80), nullable=False, index=True)
    room_number = Column(String(40), nullable=False)
    avg_consultation_mins = Column(Float, nullable=False, default=12.0)
    status = Column(String(60), nullable=False, default="Available")

    # Additive nullable columns linking doctors to RBAC users & normalized departments
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, unique=True, index=True)
    doctor_code = Column(String(30), nullable=True, unique=True, index=True)
    department_id = Column(Integer, ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True)
    specialization = Column(String(120), nullable=True)
    qualification = Column(String(120), nullable=True)
    consultation_duration = Column(Integer, nullable=True, default=15)

    user = relationship("User", back_populates="doctor_profile")
    tokens = relationship("OpdToken", back_populates="doctor", cascade="all, delete-orphan")


# ============================================================
# 3. APPOINTMENTS & TRANSACTIONAL OPD QUEUES
# ============================================================
class Appointment(Base):
    __tablename__ = "appointments"
    __table_args__ = (
        UniqueConstraint("doctor_id", "appointment_date", "token_number", name="uq_doc_date_token"),
        Index("ix_appt_doc_date_status", "doctor_id", "appointment_date", "status"),
        MYSQL_INNODB,
    )

    id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    doctor_id = Column(Integer, ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True)
    department_id = Column(Integer, ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True)
    appointment_date = Column(Date, nullable=False, index=True)
    appointment_time = Column(String(20), nullable=False)
    token_number = Column(Integer, nullable=False)  # Unique per doctor + date (formatted TKN-001 in UI)
    status = Column(String(30), nullable=False, default="Waiting", index=True)  # Waiting | Consulting | Completed | Skipped | Cancelled
    reason = Column(String(255), nullable=True)
    created_at = Column(DateTime, nullable=False, default=utc_now)

    patient = relationship("Patient")
    doctor = relationship("Doctor")
    department = relationship("Department")
    queue_entry = relationship("OpdQueue", back_populates="appointment", uselist=False)


class OpdQueue(Base):
    __tablename__ = "opd_queues"
    __table_args__ = (
        UniqueConstraint("doctor_id", "queue_date", "token_number", name="uq_queue_doc_date_token"),
        Index("ix_queue_doc_date_pos", "doctor_id", "queue_date", "queue_position"),
        MYSQL_INNODB,
    )

    id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    appointment_id = Column(Integer, ForeignKey("appointments.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    doctor_id = Column(Integer, ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    queue_date = Column(Date, nullable=False, index=True)
    token_number = Column(Integer, nullable=False)
    queue_position = Column(Integer, nullable=False, default=1)
    queue_status = Column(String(30), nullable=False, default="Waiting", index=True)  # Waiting | Consulting | Completed | Skipped | Cancelled
    called_at = Column(DateTime, nullable=True)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, nullable=False, default=utc_now, onupdate=utc_now)

    appointment = relationship("Appointment", back_populates="queue_entry")


# ============================================================
# 4. CONSULTATIONS, PRESCRIPTIONS, MEDICAL RECORDS, NOTIFICATIONS, AUDIT
# ============================================================
class Consultation(Base):
    __tablename__ = "consultations"
    __table_args__ = MYSQL_INNODB

    id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    appointment_id = Column(Integer, ForeignKey("appointments.id", ondelete="CASCADE"), nullable=False, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    doctor_id = Column(Integer, ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True)
    symptoms = Column(Text, nullable=False)
    diagnosis = Column(Text, nullable=False)
    consultation_notes = Column(Text, nullable=True)
    follow_up_date = Column(Date, nullable=True)
    created_at = Column(DateTime, nullable=False, default=utc_now)

    prescriptions = relationship("Prescription", back_populates="consultation", cascade="all, delete-orphan")


class Prescription(Base):
    __tablename__ = "prescriptions"
    __table_args__ = MYSQL_INNODB

    id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    consultation_id = Column(Integer, ForeignKey("consultations.id", ondelete="CASCADE"), nullable=False, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    doctor_id = Column(Integer, ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True)
    medicine_name = Column(String(120), nullable=False)
    dosage = Column(String(80), nullable=False)
    frequency = Column(String(80), nullable=False)
    duration = Column(String(80), nullable=False)
    instructions = Column(String(255), nullable=True)
    created_at = Column(DateTime, nullable=False, default=utc_now)

    consultation = relationship("Consultation", back_populates="prescriptions")


class MedicalRecord(Base):
    __tablename__ = "medical_records"
    __table_args__ = MYSQL_INNODB

    id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    record_type = Column(String(60), nullable=False)  # Diagnosis | Allergy | History | Lab | Imaging
    description = Column(Text, nullable=False)
    created_at = Column(DateTime, nullable=False, default=utc_now)


class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = MYSQL_INNODB

    id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(140), nullable=False)
    message = Column(Text, nullable=False)
    is_read = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, nullable=False, default=utc_now, index=True)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    __table_args__ = MYSQL_INNODB

    id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    action = Column(String(80), nullable=False, index=True)
    entity_type = Column(String(60), nullable=False)
    entity_id = Column(String(60), nullable=True)
    details = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=utc_now, index=True)


# ============================================================
# 5. EXISTING CAREPLUS CONNECT TABLES (100% PRESERVED)
# ============================================================
class OpdToken(Base):
    __tablename__ = "opd_tokens"
    __table_args__ = MYSQL_INNODB

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    token_number = Column(String(30), nullable=False, unique=True, index=True)
    patient_name = Column(String(120), nullable=False)
    doctor_id = Column(Integer, ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True)
    appointment_time = Column(String(20), nullable=False)
    priority_type = Column(String(30), nullable=False, default="Normal")
    status = Column(String(30), nullable=False, default="Waiting", index=True)
    predicted_wait_mins = Column(Float, nullable=False, default=0.0)
    created_at = Column(DateTime, nullable=False, default=utc_now, index=True)

    doctor = relationship("Doctor", back_populates="tokens")


class DiagnosticStation(Base):
    __tablename__ = "diagnostic_stations"
    __table_args__ = MYSQL_INNODB

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    station_name = Column(String(100), nullable=False, unique=True, index=True)
    floor = Column(String(60), nullable=False)
    current_queue_count = Column(Integer, nullable=False, default=0)
    avg_test_mins = Column(Float, nullable=False, default=10.0)


class LabReport(Base):
    __tablename__ = "lab_reports"
    __table_args__ = MYSQL_INNODB

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    report_code = Column(String(40), nullable=False, unique=True, index=True)
    patient_name = Column(String(120), nullable=False)
    test_category = Column(String(80), nullable=False, index=True)
    biomarkers_json = Column(Text, nullable=False)
    created_at = Column(DateTime, nullable=False, default=utc_now, index=True)


class PatientAlert(Base):
    __tablename__ = "patient_alerts"
    __table_args__ = MYSQL_INNODB

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    token_number = Column(String(30), nullable=False, unique=True, index=True)
    mobile_number = Column(String(20), nullable=False)
    notify_before_mins = Column(Integer, nullable=False, default=15)
    scheduled_alert_time = Column(String(30), nullable=False)
    status = Column(String(30), nullable=False, default="Scheduled")
    updated_at = Column(DateTime, nullable=False, default=utc_now)


class LabReportSummaryCache(Base):
    __tablename__ = "lab_report_summaries"
    __table_args__ = MYSQL_INNODB

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    report_code = Column(String(40), nullable=False, index=True)
    language = Column(String(10), nullable=False, index=True)
    summary_json = Column(Text, nullable=False)
    ai_model = Column(String(60), nullable=False, default="gemini-3.5-flash-lite")
    created_at = Column(DateTime, nullable=False, default=utc_now)
