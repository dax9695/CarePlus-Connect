# ZydusCare Flow: Smart OPD Queue & Patient Journey Companion

A production-grade, full-stack prototype tailored for **Zydus Hospitals, Ahmedabad (S.G. Highway Main Campus & Cancer Hospital)**.

Built with **Next.js (App Router)**, **React**, **Tailwind CSS**, **Recharts**, **FastAPI**, **SQLAlchemy**, **Pandas**, **Scikit-Learn**, and **SQLite (`zydus_hospital.db`)**.

---

## Core Modules

### Patient Companion View
1. **Module A — Live OPD Token & ML Wait-Time Predictor**
   - Fetches live specialists and tokens directly from SQLite (`zydus_hospital.db`).
   - Filter by Department (`Cardiac Sciences`, `Neurology`, `Gastroenterology`, `Orthopedics`, `Oncology`) & Doctor, or track by Token ID (default featured token: `ZYD-402`).
   - Displays **Current Token Serving**, **Patients Ahead of You**, **AI Predicted Wait Time** (Scikit-Learn `GradientBoostingRegressor`), and a live queue progress bar.
   - Includes **"Simulate Doctor Emergency Delay (+15 mins)"** to update SQLite, recalculate every active token for that doctor, and trigger a simulated WhatsApp/SMS alert banner (plus a **Reset Delay** button).

2. **Module B — Dynamic Health Checkup & Diagnostic Router**
   - Optimizes the **Zydus Gold Wellness Checkup** across 4 required stations: `Fasting Blood Sample`, `ECG`, `2D Echo`, and `Ultrasound`.
   - Calls a Python **greedy shortest-expected-wait routing endpoint** reading live queue counts from `diagnostic_stations`.
   - Mark any station as **Completed** to watch the remaining sequence dynamically reorder (or adjust queue counts in Admin View to watch the next recommendation switch live).

3. **Module C — Interactive Campus & Floor Wayfinder**
   - Visual interactive SVG schematic covering **Main Entrance (S.G. Highway)**, **OPD Block A (Floors 1–3)**, **NABL Diagnostic Lab**, **Zydus Cancer Hospital Wing**, and **24x7 Pharmacy**.
   - Dijkstra shortest-path routing with **Wheelchair-Accessible Route toggle**, walking times, distances, lift indicators, and step-by-step instructions.

4. **Module D — Multilingual Lab Report Explainer (EN / ગુજરાતી / हिंदी)**
   - Loads reports directly from the `lab_reports` SQLite table (`Complete Blood Count`, `Diabetic Profile`, `Lipid Profile`, plus any newly added reports).
   - Instant toggle between **English**, **ગુજરાતી (Gujarati)**, and **हिंदी (Hindi)**.
   - Color-coded biomarker badges (`Normal`, `Borderline`, `Attention Needed`), visual range bars, compassionate plain-language summaries, and **3 smart questions to ask the Zydus specialist**.

### Hospital Operations & Database Admin View
5. **Module E — Live Analytics & No-Code Data Entry Manager**
   - **Pandas Analytics**: KPI cards, Average OPD Wait Time by Department chart (Recharts), **Peak Hour Bottleneck Heatmap (9 AM – 6 PM)**, Diagnostic Room Utilization % with live `+ / -` queue controls, and ML model diagnostics (`R²`, `MAE`, `RMSE`).
   - **No-Code Demo Forms**:
     1. *Add New Doctor Form*
     2. *Generate New Patient OPD Token Form*
     3. *Add New Sample Lab Report Form* (with preset biomarker templates)
     4. *Bulk CSV Upload (with downloadable template), ML Retrain & One-Click "Reset to Default 2,000 Records" button*

---

## Project Structure

```text
zyduscare-flow/
├── README.md
├── backend/
│   ├── requirements.txt
│   ├── database.py           # SQLAlchemy engine, WAL mode, session dependency
│   ├── models.py             # 4 core SQLite ORM tables
│   ├── schemas.py            # Pydantic request/response contracts
│   ├── wait_time_model.py    # Scikit-Learn GradientBoostingRegressor pipeline
│   ├── router_logic.py       # Dynamic greedy Gold Wellness station router
│   ├── lab_explainer.py      # Multilingual EN / GU / HI biomarker explainer
│   ├── seed_database.py      # Seeds 2,000 Ahmedabad OPD records & trains ML
│   ├── main.py               # FastAPI server (CRUD, ML, analytics, CSV, reset)
│   └── zydus_hospital.db     # Generated SQLite database
└── frontend/
    ├── package.json
    ├── next.config.ts
    ├── tailwind.config.ts
    └── src/
        ├── app/              # layout.tsx, globals.css, page.tsx
        ├── lib/              # api.ts, types.ts, wayfinder-data.ts
        └── components/       # Header, PatientCompanion, Modules A-D, AdminOperations
```

---

## Database Schema (`zydus_hospital.db`)

```text
┌───────────────────────────────────────┐
│               doctors                 │
├───────────────────────────────────────┤
│ PK  id                    INTEGER     │
│     name                  VARCHAR(120)│
│     department            VARCHAR(80) │
│     room_number           VARCHAR(40) │
│     avg_consultation_mins FLOAT       │
│     status                VARCHAR(60) │
└───────────────────┬───────────────────┘
                    │ 1
                    │
                    │ * (ON DELETE CASCADE)
┌───────────────────▼───────────────────┐
│              opd_tokens               │
├───────────────────────────────────────┤
│ PK  id                    INTEGER     │
│ UQ  token_number          VARCHAR(30) │
│     patient_name          VARCHAR(120)│
│ FK  doctor_id             INTEGER     │
│     appointment_time      VARCHAR(20) │
│     priority_type         VARCHAR(30) │
│     status                VARCHAR(30) │
│     predicted_wait_mins   FLOAT       │
│     created_at            DATETIME    │
└───────────────────────────────────────┘

┌───────────────────────────────────────┐
│         diagnostic_stations           │
├───────────────────────────────────────┤
│ PK  id                    INTEGER     │
│ UQ  station_name          VARCHAR(100)│
│     floor                 VARCHAR(60) │
│     current_queue_count   INTEGER     │
│     avg_test_mins         FLOAT       │
└───────────────────────────────────────┘

┌───────────────────────────────────────┐
│             lab_reports               │
├───────────────────────────────────────┤
│ PK  id                    INTEGER     │
│ UQ  report_code           VARCHAR(40) │
│     patient_name          VARCHAR(120)│
│     test_category         VARCHAR(80) │
│     biomarkers_json       TEXT (JSON) │
│     created_at            DATETIME    │
└───────────────────────────────────────┘
```

---

## Quick Start (Run Locally)

### 1. Start the FastAPI Python Backend

```bash
cd zyduscare-flow/backend
pip install -r requirements.txt

# (Optional) Re-seed fresh 2,000 records & re-train the Scikit-Learn model:
python seed_database.py

# Start FastAPI server on http://127.0.0.1:8000
uvicorn main:app --reload --port 8000
```

Interactive Swagger API docs are available at: `http://127.0.0.1:8000/docs`

### 2. Start the Next.js Frontend

Open a **second terminal**:

```bash
cd zyduscare-flow/frontend
npm install
npm run dev
```

*(On Windows PowerShell if script execution policy blocks `npm`, use `npm.cmd install` and `npm.cmd run dev`.)*

Open your browser at **`http://localhost:3000`**.

---

## How to Add New Sample Records (Live Interview Guide)

### Option A: No-Code Admin UI (Fastest During Demos)
1. Click **Ops & Database Admin** in the top-right switcher.
2. Select the **Add / Manage Data** tab.
3. Use any of the built-in forms:
   - **Add New Doctor** → Immediately available in Department/Doctor dropdowns in Patient View.
   - **Generate Patient OPD Token** → Automatically runs the Scikit-Learn wait-time model and assigns a live token (e.g., `ZYD-473`) ready to track in Patient View.
   - **Add Sample Lab Report** → Choose `Diabetic Profile`, `Complete Blood Count`, or `Lipid Profile`, tweak biomarker numbers (e.g., raise `HbA1c` to `8.2` or lower `Hemoglobin` to `9.8`), save, then switch to **Patient Companion → Lab Report Explainer** to demo it in English, Gujarati, and Hindi!

### Option B: Bulk CSV Upload
1. In **Ops & Database Admin → Add / Manage Data**, click **CSV Template** to download `zydus_opd_bulk_template.csv`.
2. Add synthetic rows using columns: `patient_name,doctor_name,appointment_time,priority_type,status`.
3. Click **Upload CSV** — all rows are inserted into `zydus_hospital.db` and active queue wait times are recalculated automatically.
4. Click **Reset to Default 2,000 Records** anytime to restore the clean interview baseline.

### Option C: Direct SQLite CLI
```bash
cd zyduscare-flow/backend
sqlite3 zydus_hospital.db "SELECT COUNT(*) FROM opd_tokens;"
```

You can also open `zydus_hospital.db` in DB Browser for SQLite or VS Code SQLite Viewer to inspect the 4 live tables directly.
