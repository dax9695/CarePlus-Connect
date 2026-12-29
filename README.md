# CarePlus Connect — Hospital OPD Queue & 3-Portal Management System

A full-stack, mobile-responsive Hospital OPD Management System powered by **MySQL 8.0 (InnoDB)** (with automatic SQLite fallback & one-command migration), **FastAPI**, **Next.js 15**, **Tailwind CSS**, **Recharts**, **Scikit-Learn**, **Pandas**, and **Google Gemini AI**.

---

## Three Independent Role-Protected Portals

| Route | Portal | Features |
|---|---|---|
| `/` | **Portal Gateway** | Photorealistic hospital hero & entry cards for all 3 portals |
| `/login` | **Split-Screen Role Login** | Patient / Doctor / Admin tabs, Patient self-registration, dynamic role photography |
| `/patient/dashboard` | **Patient Portal** | Book appointments, unique OPD tokens, live queue wait time (auto-sync), appointment history & prescriptions, **AI-explained Lab Reports (EN / ગુજરાતી / हिंदी)**, Gold Checkup router, Campus Map, profile & notifications |
| `/doctor/dashboard` | **Doctor Clinical Cockpit** | 5 KPI cards, split **Live OPD Queue + Active Patient Spotlight**, **`CALL NEXT PATIENT`** (transaction-locked against duplicates), Start/Complete/Skip/Cancel, full patient charts & allergies, append-only consultations & multi-medicine prescriptions |
| `/admin/dashboard` | **Admin Operations Console** | Patient/Doctor/Department/Appointment/User management, live Pandas analytics, 9 AM–6 PM bottleneck heatmap, **Doctor Delay controls**, **Diagnostic Queue steppers**, **Lab Report PDF Upload with Gemini AI**, bulk CSV import & immutable audit logs |

---

## Security & Architecture Highlights
- **Authentication:** `bcrypt` password hashing (rounds=12) + opaque CSPRNG session tokens stored SHA-256 hashed in `user_sessions` (HttpOnly cookie + Bearer support) with real server-side logout revocation.
- **Authorization:** Strict backend `require_roles(...)` middleware, patient own-record ownership checks, doctor-patient assignment checks, and immutable `audit_logs`.
- **Database Safety:** MySQL 8.0 `InnoDB` (`utf8mb4`), foreign keys, unique constraints (`doctor_id, appointment_date, token_number`), parameterized SQLAlchemy queries, and row-level locking (`SELECT ... FOR UPDATE`) to prevent duplicate calls or tokens.
- **Privacy & AI:** Gemini API key & MySQL credentials live exclusively in gitignored `backend/.env`.

---

## Quick Start

### 1. Backend (FastAPI + MySQL 8.0)
```powershell
cd backend
pip install -r requirements.txt

# Configure backend/.env with your local MySQL & optional Gemini API key:
# MYSQL_HOST=127.0.0.1
# MYSQL_PORT=3306
# MYSQL_USER=root
# MYSQL_PASSWORD=YOUR_PASSWORD
# MYSQL_DATABASE=careplus_connect
# GEMINI_API_KEY=YOUR_GEMINI_KEY
# GEMINI_MODEL=gemini-3.5-flash-lite

# Optional: migrate existing SQLite data to MySQL 8.0 safely (creates backup first)
python migrate_sqlite_to_mysql.py

# Start server on http://127.0.0.1:8000
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

### 2. Frontend (Next.js 15)
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Open **`http://localhost:3000/`**.

---

## Local Development Test Accounts
*(Pre-seeded idempotently for testing — change passwords in production.)*
- **Admin:** `admin@careplus.local` / `Admin@CarePlus2026`
- **Doctor:** `dr.sameer@careplus.local` / `Doctor@CarePlus2026`
- **Doctor 2:** `dr.neha@careplus.local` / `Doctor@CarePlus2026`
- **Patient:** `patient@careplus.local` / `Patient@CarePlus2026`
- **Patient 2:** `meera@careplus.local` / `Patient@CarePlus2026`
