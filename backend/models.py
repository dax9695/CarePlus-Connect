"""SQLAlchemy ORM models matching the 4 core ZydusCare Flow SQLite tables."""

from datetime import datetime
from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from database import Base


class Doctor(Base):
    __tablename__ = "doctors"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(120), nullable=False, index=True)
    department = Column(String(80), nullable=False, index=True)
    room_number = Column(String(40), nullable=False)
    avg_consultation_mins = Column(Float, nullable=False, default=12.0)
    status = Column(String(60), nullable=False, default="Available")

    tokens = relationship("OpdToken", back_populates="doctor", cascade="all, delete-orphan")


class OpdToken(Base):
    __tablename__ = "opd_tokens"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    token_number = Column(String(30), nullable=False, unique=True, index=True)
    patient_name = Column(String(120), nullable=False)
    doctor_id = Column(Integer, ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True)
    appointment_time = Column(String(20), nullable=False)  # e.g., "10:30"
    priority_type = Column(String(30), nullable=False, default="Normal")  # Normal | Senior Citizen | Emergency
    status = Column(String(30), nullable=False, default="Waiting", index=True)  # Waiting | Serving | Completed | Cancelled
    predicted_wait_mins = Column(Float, nullable=False, default=0.0)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow, index=True)

    doctor = relationship("Doctor", back_populates="tokens")


class DiagnosticStation(Base):
    __tablename__ = "diagnostic_stations"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    station_name = Column(String(100), nullable=False, unique=True, index=True)
    floor = Column(String(60), nullable=False)
    current_queue_count = Column(Integer, nullable=False, default=0)
    avg_test_mins = Column(Float, nullable=False, default=10.0)


class LabReport(Base):
    __tablename__ = "lab_reports"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    report_code = Column(String(40), nullable=False, unique=True, index=True)
    patient_name = Column(String(120), nullable=False)
    test_category = Column(String(80), nullable=False, index=True)
    biomarkers_json = Column(Text, nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow, index=True)
