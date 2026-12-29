"""Seed script for CarePlus Connect: initializes careplus_hospital.db with 2,000 realistic
Ahmedabad OPD records and auto-trains the Scikit-Learn wait-time model.
"""

from __future__ import annotations

import json
import random
from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from database import Base, SessionLocal, engine
from models import DiagnosticStation, Doctor, LabReport, OpdToken
from wait_time_model import train_wait_time_model

FIRST_NAMES = [
    "Aarav", "Vivaan", "Pranav", "Dhruv", "Devansh", "Harsh", "Krunal", "Nirav",
    "Parth", "Rohan", "Siddharth", "Tanmay", "Yash", "Bhavesh", "Chirag", "Dipak",
    "Gautam", "Hemant", "Jignesh", "Kalpesh", "Manish", "Nikhil", "Pankaj", "Rajesh",
    "Suresh", "Ananya", "Diya", "Isha", "Kavya", "Meera", "Nidhi", "Pooja",
    "Priya", "Riya", "Shruti", "Tanvi", "Urmi", "Vaishali", "Asha", "Bhavna",
    "Chhaya", "Dipti", "Falguni", "Geeta", "Hetal", "Janki", "Komal", "Minal",
    "Neha", "Rekha", "Sonal", "Zalak", "Mahesh", "Ramesh", "Kishore", "Savitaben",
    "Kantaben", "Pravinbhai", "Ashokbhai", "Nitinbhai", "Harshadbhai", "Sunita",
]

LAST_NAMES = [
    "Patel", "Shah", "Desai", "Mehta", "Joshi", "Parikh", "Pandya", "Bhatt",
    "Trivedi", "Modi", "Thakkar", "Panchal", "Solanki", "Chauhan", "Vaghela", "Rathod",
    "Choksi", "Soni", "Gajjar", "Parmar", "Jadeja", "Zala", "Gohil", "Barot",
    "Shukla", "Upadhyay", "Vyas", "Kulkarni", "Sharma", "Nair", "Iyer", "Dave",
]

DOCTORS_SEED = [
    # Cardiac Sciences (OPD Block A - Floor 2)
    ("Dr. Sameer Dani", "Cardiac Sciences", "Block A - 201", 14.0, "Available"),
    ("Dr. Kaushik Parikh", "Cardiac Sciences", "Block A - 202", 16.0, "Available"),
    ("Dr. Meenakshi Shah", "Cardiac Sciences", "Block A - 204", 12.0, "Available"),
    # Neurology (OPD Block A - Floor 3)
    ("Dr. Arvind Vyas", "Neurology", "Block A - 301", 15.0, "Available"),
    ("Dr. Neha Desai", "Neurology", "Block A - 302", 14.0, "Available"),
    ("Dr. Pranav Joshi", "Neurology", "Block A - 305", 13.0, "Available"),
    # Gastroenterology (OPD Block A - Floor 1)
    ("Dr. Rajesh Bhatt", "Gastroenterology", "Block A - 104", 11.0, "Available"),
    ("Dr. Kinjal Mehta", "Gastroenterology", "Block A - 106", 12.0, "Available"),
    ("Dr. Sanjay Trivedi", "Gastroenterology", "Block A - 108", 13.0, "Available"),
    # Orthopedics (OPD Block A - Floor 1)
    ("Dr. Vikram Patel", "Orthopedics", "Block A - 110", 12.0, "Available"),
    ("Dr. Hardik Solanki", "Orthopedics", "Block A - 112", 10.0, "Available"),
    ("Dr. Anjali Dave", "Orthopedics", "Block A - 114", 11.0, "Available"),
    # Oncology (CarePlus Oncology Wing)
    ("Dr. Devendra Pandya", "Oncology", "Cancer Wing - 102", 18.0, "Available"),
    ("Dr. Aditi Kulkarni", "Oncology", "Cancer Wing - 105", 20.0, "Available"),
    ("Dr. Rohan Choksi", "Oncology", "Cancer Wing - 201", 17.0, "Available"),
]

STATIONS_SEED = [
    ("Fasting Blood Sample", "Ground Floor - NABL Lab", 4, 6.0),
    ("ECG", "1st Floor - OPD Block A", 2, 8.0),
    ("2D Echo", "1st Floor - OPD Block A", 6, 15.0),
    ("Ultrasound", "Ground Floor - Radiology", 5, 14.0),
    ("Chest X-Ray", "Ground Floor - Radiology", 3, 7.0),
    ("Dexa Bone Scan", "2nd Floor - Diagnostics", 1, 12.0),
]

LAB_REPORTS_SEED = [
    {
        "report_code": "ZYD-LAB-2401",
        "patient_name": "Rameshbhai Patel",
        "test_category": "Diabetic Profile",
        "biomarkers": [
            {"name": "HbA1c", "value": 7.8, "unit": "%", "ref_low": 4.0, "ref_high": 5.6},
            {"name": "Fasting Glucose", "value": 154, "unit": "mg/dL", "ref_low": 70, "ref_high": 100},
            {"name": "Hemoglobin", "value": 13.8, "unit": "g/dL", "ref_low": 13.0, "ref_high": 17.0},
        ],
    },
    {
        "report_code": "ZYD-LAB-2402",
        "patient_name": "Bhavnaben Shah",
        "test_category": "Complete Blood Count",
        "biomarkers": [
            {"name": "Hemoglobin", "value": 10.1, "unit": "g/dL", "ref_low": 12.0, "ref_high": 15.5},
            {"name": "WBC Count", "value": 8400, "unit": "/uL", "ref_low": 4000, "ref_high": 11000},
            {"name": "Platelets", "value": 248000, "unit": "/uL", "ref_low": 150000, "ref_high": 450000},
        ],
    },
    {
        "report_code": "ZYD-LAB-2403",
        "patient_name": "Krunal Mehta",
        "test_category": "Lipid Profile",
        "biomarkers": [
            {"name": "Total Cholesterol", "value": 238, "unit": "mg/dL", "ref_low": 125, "ref_high": 200},
            {"name": "LDL Cholesterol", "value": 152, "unit": "mg/dL", "ref_low": 0, "ref_high": 100},
            {"name": "HDL Cholesterol", "value": 39, "unit": "mg/dL", "ref_low": 40, "ref_high": 60},
            {"name": "Triglycerides", "value": 182, "unit": "mg/dL", "ref_low": 0, "ref_high": 150},
        ],
    },
    {
        "report_code": "ZYD-LAB-2404",
        "patient_name": "Ananya Desai",
        "test_category": "Complete Blood Count",
        "biomarkers": [
            {"name": "Hemoglobin", "value": 13.4, "unit": "g/dL", "ref_low": 12.0, "ref_high": 15.5},
            {"name": "WBC Count", "value": 6800, "unit": "/uL", "ref_low": 4000, "ref_high": 11000},
            {"name": "Platelets", "value": 310000, "unit": "/uL", "ref_low": 150000, "ref_high": 450000},
        ],
    },
    {
        "report_code": "ZYD-LAB-2405",
        "patient_name": "Harshadbhai Joshi",
        "test_category": "Diabetic Profile",
        "biomarkers": [
            {"name": "HbA1c", "value": 5.9, "unit": "%", "ref_low": 4.0, "ref_high": 5.6},
            {"name": "Fasting Glucose", "value": 108, "unit": "mg/dL", "ref_low": 70, "ref_high": 100},
            {"name": "Triglycerides", "value": 146, "unit": "mg/dL", "ref_low": 0, "ref_high": 150},
        ],
    },
    {
        "report_code": "ZYD-LAB-2406",
        "patient_name": "Savitaben Parmar",
        "test_category": "Lipid Profile",
        "biomarkers": [
            {"name": "Total Cholesterol", "value": 186, "unit": "mg/dL", "ref_low": 125, "ref_high": 200},
            {"name": "LDL Cholesterol", "value": 96, "unit": "mg/dL", "ref_low": 0, "ref_high": 100},
            {"name": "HDL Cholesterol", "value": 52, "unit": "mg/dL", "ref_low": 40, "ref_high": 60},
            {"name": "Triglycerides", "value": 124, "unit": "mg/dL", "ref_low": 0, "ref_high": 150},
        ],
    },
]

# Peak-weighted OPD hours (9 AM - 6 PM)
HOUR_CHOICES = [9, 10, 11, 12, 13, 14, 15, 16, 17]
HOUR_WEIGHTS = [8, 16, 19, 15, 6, 7, 10, 12, 7]


def _random_name(rng: random.Random) -> str:
    return f"{rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}"


def _synthetic_wait_time(
    avg_consult: float,
    patients_ahead: int,
    hour: int,
    priority: str,
    rng: random.Random,
) -> float:
    priority_factor = {"Emergency": 0.25, "Senior Citizen": 0.72, "Normal": 1.0}[priority]
    peak_mult = 1.28 if hour in (10, 11, 12, 16, 17) else (0.88 if hour in (9, 14) else 1.05)
    raw = patients_ahead * avg_consult * priority_factor * peak_mult
    noise = rng.gauss(0, max(1.5, raw * 0.08))
    return round(max(2.0, min(180.0, raw + noise)), 1)


def seed_database(reset: bool = False, target_tokens: int = 2000) -> dict:
    """Create schema, optionally reset existing records, seed 2,000 OPD tokens, and train ML."""
    rng = random.Random(2026)
    Base.metadata.create_all(bind=engine)
    db: Session = SessionLocal()

    try:
        if reset:
            db.query(OpdToken).delete()
            db.query(LabReport).delete()
            db.query(DiagnosticStation).delete()
            db.query(Doctor).delete()
            db.commit()

        existing_tokens = db.query(OpdToken).count()
        if existing_tokens > 0 and not reset:
            model_meta = train_wait_time_model(db)
            return {
                "status": "already_seeded",
                "doctors": db.query(Doctor).count(),
                "tokens": existing_tokens,
                "stations": db.query(DiagnosticStation).count(),
                "lab_reports": db.query(LabReport).count(),
                "model": model_meta,
            }

        # 1. Seed Doctors
        doctors = []
        for name, dept, room, avg_m, status in DOCTORS_SEED:
            doc = Doctor(
                name=name,
                department=dept,
                room_number=room,
                avg_consultation_mins=avg_m,
                status=status,
            )
            db.add(doc)
            doctors.append(doc)
        db.flush()

        # 2. Seed Diagnostic Stations
        for s_name, floor, q_count, avg_m in STATIONS_SEED:
            db.add(
                DiagnosticStation(
                    station_name=s_name,
                    floor=floor,
                    current_queue_count=q_count,
                    avg_test_mins=avg_m,
                )
            )

        # 3. Seed Lab Reports
        now = datetime.now()
        for idx, report in enumerate(LAB_REPORTS_SEED):
            db.add(
                LabReport(
                    report_code=report["report_code"],
                    patient_name=report["patient_name"],
                    test_category=report["test_category"],
                    biomarkers_json=json.dumps(report["biomarkers"]),
                    created_at=now - timedelta(hours=idx * 5 + 1),
                )
            )

        # 4. Seed 2,000 realistic OPD tokens (approx 1,920 historical + 80 live today)
        tokens_to_add = []
        live_count = 75
        historical_count = target_tokens - live_count
        used_numbers = set()

        # Historical completed records over last 30 days
        for i in range(historical_count):
            doc = rng.choice(doctors)
            days_ago = rng.randint(1, 30)
            hour = rng.choices(HOUR_CHOICES, weights=HOUR_WEIGHTS, k=1)[0]
            minute = rng.choice([0, 10, 15, 20, 30, 40, 45, 50])
            created_dt = (now - timedelta(days=days_ago)).replace(
                hour=hour, minute=minute, second=rng.randint(0, 59), microsecond=0
            )
            priority = rng.choices(
                ["Normal", "Senior Citizen", "Emergency"],
                weights=[72, 22, 6],
                k=1,
            )[0]
            # Realistic queue depth by hour
            base_ahead = rng.randint(2, 9) if hour in (10, 11, 12, 16, 17) else rng.randint(0, 5)
            wait_mins = _synthetic_wait_time(
                doc.avg_consultation_mins, base_ahead, hour, priority, rng
            )
            status = "Completed" if rng.random() > 0.03 else "Cancelled"
            token_num = f"ZYD-H{1001 + i}"
            used_numbers.add(token_num)
            tokens_to_add.append(
                OpdToken(
                    token_number=token_num,
                    patient_name=_random_name(rng),
                    doctor_id=doc.id,
                    appointment_time=f"{hour:02d}:{minute:02d}",
                    priority_type=priority,
                    status=status,
                    predicted_wait_mins=wait_mins,
                    created_at=created_dt,
                )
            )

        # Active today's queue per doctor (guaranteeing ZYD-402 on Dr. Sameer Dani - Cardiac Sciences)
        featured_doctor = doctors[0]
        live_num = 398
        today_start = now.replace(hour=9, minute=30, second=0, microsecond=0)

        # Create clean active queue for Cardiac lead doctor including ZYD-402
        cardiac_live = [
            ("ZYD-398", "Pravinbhai Shah", "09:45", "Normal", "Serving", 0.0, 0),
            ("ZYD-399", "Kantaben Patel", "10:00", "Senior Citizen", "Waiting", 11.0, 3),
            ("ZYD-400", "Nikhil Trivedi", "10:15", "Normal", "Waiting", 26.0, 6),
            ("ZYD-401", "Meera Parikh", "10:30", "Normal", "Waiting", 41.0, 9),
            ("ZYD-402", "Devansh Desai", "10:45", "Normal", "Waiting", 56.0, 12),
            ("ZYD-403", "Hetal Joshi", "11:00", "Senior Citizen", "Waiting", 52.0, 15),
        ]
        for tnum, pname, atime, prio, st, wait_m, offset in cardiac_live:
            used_numbers.add(tnum)
            tokens_to_add.append(
                OpdToken(
                    token_number=tnum,
                    patient_name=pname,
                    doctor_id=featured_doctor.id,
                    appointment_time=atime,
                    priority_type=prio,
                    status=st,
                    predicted_wait_mins=wait_m,
                    created_at=today_start + timedelta(minutes=offset),
                )
            )

        remaining_live = live_count - len(cardiac_live)
        live_seq = 404
        for idx in range(remaining_live):
            doc = doctors[1 + (idx % (len(doctors) - 1))]
            token_num = f"ZYD-{live_seq}"
            live_seq += 1
            while token_num in used_numbers:
                token_num = f"ZYD-{live_seq}"
                live_seq += 1
            used_numbers.add(token_num)

            doc_live_pos = idx // (len(doctors) - 1)
            status = "Serving" if doc_live_pos == 0 else "Waiting"
            hour = rng.choices([10, 11, 12, 15, 16], weights=[25, 30, 20, 15, 10], k=1)[0]
            minute = rng.choice([0, 15, 30, 45])
            priority = rng.choices(
                ["Normal", "Senior Citizen", "Emergency"],
                weights=[68, 24, 8],
                k=1,
            )[0]
            ahead = 0 if status == "Serving" else doc_live_pos
            wait_mins = (
                0.0
                if status == "Serving"
                else _synthetic_wait_time(doc.avg_consultation_mins, ahead, hour, priority, rng)
            )
            tokens_to_add.append(
                OpdToken(
                    token_number=token_num,
                    patient_name=_random_name(rng),
                    doctor_id=doc.id,
                    appointment_time=f"{hour:02d}:{minute:02d}",
                    priority_type=priority,
                    status=status,
                    predicted_wait_mins=wait_mins,
                    created_at=today_start + timedelta(minutes=18 + idx),
                )
            )

        db.bulk_save_objects(tokens_to_add)
        db.commit()

        # 5. Auto-train Scikit-Learn wait-time prediction model
        model_meta = train_wait_time_model(db)

        return {
            "status": "seeded",
            "doctors": len(doctors),
            "tokens": len(tokens_to_add),
            "stations": len(STATIONS_SEED),
            "lab_reports": len(LAB_REPORTS_SEED),
            "model": model_meta,
        }
    finally:
        db.close()


if __name__ == "__main__":
    summary = seed_database(reset=True, target_tokens=2000)
    print(json.dumps(summary, indent=2))
