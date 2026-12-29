"""Idempotent, non-destructive schema migration & 3-portal RBAC seed helper.

- NEVER drops tables or deletes existing patient/token/report records.
- Adds missing nullable columns to existing `doctors` table safely.
- Creates normalized departments, dev RBAC accounts (Admin, Doctors, Patients),
  today's transactional appointments/opd_queues, sample medical history,
  consultation, and prescription — only when absent.
"""

from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

from auth import hash_password
from database import Base, IS_MYSQL, engine
from models import (
    Appointment,
    Consultation,
    Department,
    Doctor,
    MedicalRecord,
    Notification,
    OpdQueue,
    Patient,
    Prescription,
    User,
    utc_now,
)

DEPARTMENT_DESCRIPTIONS = {
    "Cardiac Sciences": "Interventional cardiology, echocardiography, heart rhythm & preventive heart care.",
    "Neurology": "Brain, spine, stroke recovery, headache & neuromuscular specialist clinic.",
    "Gastroenterology": "Digestive health, liver care, endoscopy & metabolic nutrition services.",
    "Orthopedics": "Joint replacement, sports injury, fracture care & spine rehabilitation.",
    "Oncology": "CarePlus Oncology Wing — medical, surgical & radiation oncology.",
}


def apply_safe_migrations() -> None:
    """Create missing tables and safely add new nullable columns to existing `doctors` table."""
    Base.metadata.create_all(bind=engine)

    insp = inspect(engine)
    if "doctors" in insp.get_table_names():
        existing_cols = {c["name"] for c in insp.get_columns("doctors")}
        additions = [
            ("user_id", "INTEGER NULL"),
            ("doctor_code", "VARCHAR(30) NULL"),
            ("department_id", "INTEGER NULL"),
            ("specialization", "VARCHAR(120) NULL"),
            ("qualification", "VARCHAR(120) NULL"),
            ("consultation_duration", "INTEGER DEFAULT 15"),
        ]
        with engine.begin() as conn:
            for col_name, col_type in additions:
                if col_name not in existing_cols:
                    conn.execute(text(f"ALTER TABLE doctors ADD COLUMN {col_name} {col_type}"))

            # Ensure unique lookup indexes on newly added doctor keys (MySQL + SQLite)
            if not IS_MYSQL:
                conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_doctors_user_id ON doctors(user_id)"))
                conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_doctors_doctor_code ON doctors(doctor_code)"))


def ensure_portal_seed_data(db: Session) -> dict:
    """Idempotently seed departments, Admin/Doctor/Patient dev accounts & sample queue records."""
    created_summary = {"departments": 0, "users": 0, "appointments": 0}

    # 1. Seed Departments from existing doctors + standard 5 departments
    all_dept_names = set(DEPARTMENT_DESCRIPTIONS.keys())
    for (dept_name,) in db.query(Doctor.department).distinct().all():
        if dept_name:
            all_dept_names.add(dept_name)

    dept_map: dict[str, Department] = {}
    for name in sorted(all_dept_names):
        dept = db.query(Department).filter(Department.department_name == name).first()
        if not dept:
            dept = Department(
                department_name=name,
                description=DEPARTMENT_DESCRIPTIONS.get(name, f"{name} Outpatient Clinic"),
                status="active",
            )
            db.add(dept)
            db.flush()
            created_summary["departments"] += 1
        dept_map[name] = dept

    # Link existing doctors to department_id & doctor_code without altering existing columns
    doctors = db.query(Doctor).order_by(Doctor.id.asc()).all()
    for idx, doc in enumerate(doctors, start=1):
        changed = False
        if not doc.doctor_code:
            doc.doctor_code = f"DOC-{100 + idx}"
            changed = True
        if not doc.department_id and doc.department in dept_map:
            doc.department_id = dept_map[doc.department].id
            changed = True
        if not doc.specialization:
            doc.specialization = doc.department
            changed = True
        if not doc.qualification:
            doc.qualification = "MBBS, MD (CarePlus Faculty)"
            changed = True
        if not doc.consultation_duration:
            doc.consultation_duration = int(round(doc.avg_consultation_mins or 15))
            changed = True
        if changed:
            db.flush()

    # 1b. Idempotent rename of legacy @zydus.local demo accounts & labels -> CarePlus
    legacy_users = db.query(User).filter(User.email.like("%@zydus.local")).all()
    for lu in legacy_users:
        new_email = lu.email.replace("@zydus.local", "@careplus.local")
        exists = db.query(User).filter(User.email == new_email).first()
        if not exists:
            lu.email = new_email
            if lu.role == "admin":
                lu.password_hash = hash_password("Admin@CarePlus2026")
            elif lu.role == "doctor":
                lu.password_hash = hash_password("Doctor@CarePlus2026")
            else:
                lu.password_hash = hash_password("Patient@CarePlus2026")
    if legacy_users:
        db.flush()

    for d_row in db.query(Department).all():
        if d_row.description and "Zydus" in d_row.description:
            d_row.description = (
                d_row.description.replace("Zydus Cancer Hospital Wing", "CarePlus Oncology Wing")
                .replace("Zydus Hospitals", "CarePlus Hospital")
                .replace("Zydus", "CarePlus")
            )
    for doc_row in db.query(Doctor).all():
        if doc_row.qualification and "Zydus" in doc_row.qualification:
            doc_row.qualification = doc_row.qualification.replace("Zydus", "CarePlus")
    db.flush()

    # 2. Seed Admin User (idempotent)
    admin = db.query(User).filter(User.email == "admin@careplus.local").first()
    if not admin:
        admin = User(
            name="Hospital Administrator",
            email="admin@careplus.local",
            phone="+91 79 0000 1000",
            password_hash=hash_password("Admin@CarePlus2026"),
            role="admin",
            status="active",
        )
        db.add(admin)
        db.flush()
        created_summary["users"] += 1

    # 3. Seed Primary Doctor Accounts linked to real existing doctors
    doc_sameer = (
        db.query(Doctor).filter(Doctor.name.ilike("%Sameer Dani%")).first()
        or (doctors[0] if doctors else None)
    )
    if doc_sameer:
        u_doc1 = db.query(User).filter(User.email == "dr.sameer@careplus.local").first()
        if not u_doc1:
            u_doc1 = User(
                name=doc_sameer.name,
                email="dr.sameer@careplus.local",
                phone="+91 98250 10001",
                password_hash=hash_password("Doctor@CarePlus2026"),
                role="doctor",
                status="active",
            )
            db.add(u_doc1)
            db.flush()
            created_summary["users"] += 1
        doc_sameer.user_id = u_doc1.id
        db.flush()

    doc_neha = (
        db.query(Doctor).filter(Doctor.name.ilike("%Neha Desai%")).first()
        or (doctors[1] if len(doctors) > 1 else None)
    )
    if doc_neha and doc_neha.id != (doc_sameer.id if doc_sameer else None):
        u_doc2 = db.query(User).filter(User.email == "dr.neha@careplus.local").first()
        if not u_doc2:
            u_doc2 = User(
                name=doc_neha.name,
                email="dr.neha@careplus.local",
                phone="+91 98250 10002",
                password_hash=hash_password("Doctor@CarePlus2026"),
                role="doctor",
                status="active",
            )
            db.add(u_doc2)
            db.flush()
            created_summary["users"] += 1
        doc_neha.user_id = u_doc2.id
        db.flush()

    # 4. Seed 4 Patient Accounts (2 primary test accounts + 2 queue patients for rich Doctor Queue)
    sample_patients = [
        {
            "name": "Devansh Desai",
            "email": "patient@careplus.local",
            "phone": "+91 98765 43210",
            "patient_code": "PAT-1001",
            "dob": date(1992, 6, 14),
            "gender": "Male",
            "address": "Prahlad Nagar, Ahmedabad",
            "allergies": "Penicillin (mild rash)",
            "medical_history": "Mild hypertension (managed since 2023)",
            "current_medications": "Telmisartan 20mg once daily",
        },
        {
            "name": "Meera Parikh",
            "email": "meera@careplus.local",
            "phone": "+91 98250 22002",
            "patient_code": "PAT-1002",
            "dob": date(1988, 11, 3),
            "gender": "Female",
            "address": "Satellite, Ahmedabad",
            "allergies": "None reported",
            "medical_history": "Vitamin D deficiency, annual cardiac checkup",
            "current_medications": "Cholecalciferol 60,000 IU weekly",
        },
        {
            "name": "Pravinbhai Shah",
            "email": "pravin@careplus.local",
            "phone": "+91 98250 33003",
            "patient_code": "PAT-1003",
            "dob": date(1961, 3, 21),
            "gender": "Male",
            "address": "Bodakdev, Ahmedabad",
            "allergies": "Sulfa drugs",
            "medical_history": "Type 2 Diabetes Mellitus, Dyslipidemia",
            "current_medications": "Metformin 500mg BD, Atorvastatin 10mg HS",
        },
        {
            "name": "Hetal Joshi",
            "email": "hetal@careplus.local",
            "phone": "+91 98250 44004",
            "patient_code": "PAT-1004",
            "dob": date(1975, 9, 9),
            "gender": "Female",
            "address": "Vastrapur, Ahmedabad",
            "allergies": "Aspirin sensitivity",
            "medical_history": "Seasonal asthma, intermittent palpitations",
            "current_medications": "Inhaled Budesonide PRN",
        },
    ]

    patient_objs: list[Patient] = []
    for sp in sample_patients:
        u = db.query(User).filter(User.email == sp["email"]).first()
        if not u:
            u = User(
                name=sp["name"],
                email=sp["email"],
                phone=sp["phone"],
                password_hash=hash_password("Patient@CarePlus2026"),
                role="patient",
                status="active",
            )
            db.add(u)
            db.flush()
            created_summary["users"] += 1
        pat = db.query(Patient).filter(Patient.user_id == u.id).first()
        if not pat:
            pat = Patient(
                user_id=u.id,
                patient_code=sp["patient_code"],
                date_of_birth=sp["dob"],
                gender=sp["gender"],
                address=sp["address"],
                allergies=sp["allergies"],
                medical_history=sp["medical_history"],
                current_medications=sp["current_medications"],
            )
            db.add(pat)
            db.flush()
        patient_objs.append(pat)

    # 5. Seed today's real transactional OPD queue for Dr. Sameer Dani if none exist today
    today = date.today()
    if doc_sameer and db.query(Appointment).filter(
        Appointment.doctor_id == doc_sameer.id,
        Appointment.appointment_date == today,
    ).count() == 0:
        slots = [
            (patient_objs[2], "10:00", 1, "Waiting", "Routine diabetes & cardiac review"),
            (patient_objs[1], "10:15", 2, "Waiting", "Mild chest discomfort follow-up"),
            (patient_objs[0], "10:30", 3, "Waiting", "Blood pressure check & ECG review"),
            (patient_objs[3], "10:45", 4, "Waiting", "Occasional palpitations evaluation"),
        ]
        for pat, slot_time, tok_num, status, reason in slots:
            appt = Appointment(
                patient_id=pat.id,
                doctor_id=doc_sameer.id,
                department_id=doc_sameer.department_id,
                appointment_date=today,
                appointment_time=slot_time,
                token_number=tok_num,
                status=status,
                reason=reason,
                created_at=utc_now(),
            )
            db.add(appt)
            db.flush()
            db.add(
                OpdQueue(
                    appointment_id=appt.id,
                    doctor_id=doc_sameer.id,
                    patient_id=pat.id,
                    queue_date=today,
                    token_number=tok_num,
                    queue_position=tok_num,
                    queue_status=status,
                    updated_at=utc_now(),
                )
            )
            created_summary["appointments"] += 1

        # Add one historical completed consultation + prescription for PAT-1001 (Devansh Desai)
        past_date = today - timedelta(days=30)
        past_appt = Appointment(
            patient_id=patient_objs[0].id,
            doctor_id=doc_sameer.id,
            department_id=doc_sameer.department_id,
            appointment_date=past_date,
            appointment_time="11:00",
            token_number=1,
            status="Completed",
            reason="Annual Cardiac Preventive Screening",
            created_at=utc_now() - timedelta(days=30),
        )
        db.add(past_appt)
        db.flush()
        db.add(
            OpdQueue(
                appointment_id=past_appt.id,
                doctor_id=doc_sameer.id,
                patient_id=patient_objs[0].id,
                queue_date=past_date,
                token_number=1,
                queue_position=1,
                queue_status="Completed",
                completed_at=utc_now() - timedelta(days=30),
                updated_at=utc_now() - timedelta(days=30),
            )
        )
        consult = Consultation(
            appointment_id=past_appt.id,
            patient_id=patient_objs[0].id,
            doctor_id=doc_sameer.id,
            symptoms="Occasional evening fatigue, no chest pain",
            diagnosis="Essential Hypertension (Stage 1, well controlled)",
            consultation_notes="BP 128/82 mmHg. ECG sinus rhythm. Continue low-sodium diet and brisk walking.",
            follow_up_date=today,
            created_at=utc_now() - timedelta(days=30),
        )
        db.add(consult)
        db.flush()
        db.add(
            Prescription(
                consultation_id=consult.id,
                patient_id=patient_objs[0].id,
                doctor_id=doc_sameer.id,
                medicine_name="Telmisartan",
                dosage="20 mg",
                frequency="Once daily (morning)",
                duration="30 days",
                instructions="Take after breakfast with plain water",
                created_at=utc_now() - timedelta(days=30),
            )
        )
        db.add(
            MedicalRecord(
                patient_id=patient_objs[0].id,
                record_type="Diagnosis",
                description="Hypertension baseline recorded — responding well to lifestyle + Telmisartan 20mg.",
                created_at=utc_now() - timedelta(days=30),
            )
        )
        db.add(
            Notification(
                user_id=patient_objs[0].user_id,
                title="Appointment Confirmed — Token #003",
                message=f"Your appointment with {doc_sameer.name} is scheduled for today at 10:30 AM. Track live queue from your dashboard.",
                is_read=False,
                created_at=utc_now(),
            )
        )

    db.commit()
    return created_summary
