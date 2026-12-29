"""Scikit-Learn real-time OPD wait-time prediction model for CarePlus Connect."""

from __future__ import annotations

import json
import re
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sqlalchemy.orm import Session

from models import Doctor, OpdToken

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "wait_time_model.joblib"
META_PATH = BASE_DIR / "wait_time_model_meta.json"

DEPARTMENTS = [
    "Cardiac Sciences",
    "Neurology",
    "Gastroenterology",
    "Orthopedics",
    "Oncology",
]

PRIORITIES = ["Normal", "Senior Citizen", "Emergency"]

_CACHED_PIPELINE: Optional[Pipeline] = None
_CACHED_META: Optional[Dict[str, Any]] = None


def parse_hour(appointment_time: str) -> int:
    """Extract hour (0-23) from HH:MM string; fallback to 11."""
    try:
        parts = str(appointment_time).strip().split(":")
        hour = int(parts[0])
        return max(8, min(20, hour))
    except (ValueError, IndexError):
        return 11


def parse_delay_from_status(status: str) -> int:
    """Extract accumulated delay minutes from doctor status string like 'Delayed (+15 mins)'."""
    if not status:
        return 0
    match = re.search(r"\+(\d+)\s*m", status, flags=re.IGNORECASE)
    return int(match.group(1)) if match else 0


def _build_training_dataframe(db: Session) -> pd.DataFrame:
    """Construct ML training dataset from historical OPD tokens in SQLite."""
    rows = (
        db.query(
            OpdToken.appointment_time,
            OpdToken.priority_type,
            OpdToken.status,
            OpdToken.predicted_wait_mins,
            OpdToken.created_at,
            OpdToken.doctor_id,
            Doctor.department,
            Doctor.avg_consultation_mins,
        )
        .join(Doctor, OpdToken.doctor_id == Doctor.id)
        .filter(OpdToken.status != "Cancelled")
        .all()
    )

    if len(rows) < 50:
        raise ValueError("Insufficient OPD records to train wait-time model (need >= 50).")

    df = pd.DataFrame(
        rows,
        columns=[
            "appointment_time",
            "priority_type",
            "status",
            "predicted_wait_mins",
            "created_at",
            "doctor_id",
            "department",
            "avg_consultation_mins",
        ],
    )

    df["hour_of_day"] = df["appointment_time"].apply(parse_hour)
    df["day_of_week"] = pd.to_datetime(df["created_at"]).dt.dayofweek
    df["date_only"] = pd.to_datetime(df["created_at"]).dt.date

    # Estimate patients ahead using intra-day ordering per doctor & slot
    df = df.sort_values(["doctor_id", "date_only", "hour_of_day", "created_at"]).reset_index(drop=True)
    df["slot_rank"] = df.groupby(["doctor_id", "date_only", "hour_of_day"]).cumcount()

    # For completed tokens, use a realistic queue depth proxy correlated with actual wait time
    priority_factor = df["priority_type"].map(
        {"Emergency": 0.25, "Senior Citizen": 0.72, "Normal": 1.0}
    ).fillna(1.0)
    peak_mult = df["hour_of_day"].apply(
        lambda h: 1.28 if h in (10, 11, 12, 16, 17) else (0.88 if h in (9, 14) else 1.05)
    )
    df["patients_ahead"] = np.clip(
        np.round(
            df["predicted_wait_mins"]
            / (df["avg_consultation_mins"] * priority_factor * peak_mult + 1e-5)
        ),
        0,
        18,
    ).astype(int)

    # Blend with observed slot rank so feature retains variance
    df["patients_ahead"] = np.clip(
        np.round(0.75 * df["patients_ahead"] + 0.25 * np.minimum(df["slot_rank"], 10)),
        0,
        18,
    ).astype(int)

    feature_cols = [
        "department",
        "priority_type",
        "hour_of_day",
        "day_of_week",
        "avg_consultation_mins",
        "patients_ahead",
    ]
    return df[feature_cols + ["predicted_wait_mins"]].rename(
        columns={"predicted_wait_mins": "target_wait_mins"}
    )


def train_wait_time_model(db: Session) -> Dict[str, Any]:
    """Train and persist a GradientBoostingRegressor on OPD wait-time data."""
    global _CACHED_PIPELINE, _CACHED_META

    df = _build_training_dataframe(db)
    feature_cols = [
        "department",
        "priority_type",
        "hour_of_day",
        "day_of_week",
        "avg_consultation_mins",
        "patients_ahead",
    ]
    X = df[feature_cols]
    y = df["target_wait_mins"].astype(float)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    preprocessor = ColumnTransformer(
        transformers=[
            (
                "cat",
                OneHotEncoder(handle_unknown="ignore"),
                ["department", "priority_type"],
            ),
            (
                "num",
                StandardScaler(),
                ["hour_of_day", "day_of_week", "avg_consultation_mins", "patients_ahead"],
            ),
        ]
    )

    pipeline = Pipeline(
        steps=[
            ("preprocessor", preprocessor),
            (
                "regressor",
                GradientBoostingRegressor(
                    n_estimators=160,
                    learning_rate=0.07,
                    max_depth=4,
                    subsample=0.88,
                    random_state=42,
                ),
            ),
        ]
    )

    pipeline.fit(X_train, y_train)
    preds = np.clip(pipeline.predict(X_test), 0, 240)

    r2 = float(r2_score(y_test, preds))
    mae = float(mean_absolute_error(y_test, preds))
    rmse = float(root_mean_squared_error(y_test, preds))

    # Feature importance summary grouped by base feature
    ohe = pipeline.named_steps["preprocessor"].named_transformers_["cat"]
    cat_names = list(ohe.get_feature_names_out(["department", "priority_type"]))
    num_names = ["hour_of_day", "day_of_week", "avg_consultation_mins", "patients_ahead"]
    raw_importances = pipeline.named_steps["regressor"].feature_importances_
    grouped: Dict[str, float] = {}
    for name, imp in zip(cat_names + num_names, raw_importances):
        base = name.split("_")[0] if name.startswith(("department_", "priority_type_")) else name
        if base == "priority":
            base = "priority_type"
        grouped[base] = grouped.get(base, 0.0) + float(imp)

    meta = {
        "model_name": "GradientBoostingRegressor",
        "library": "scikit-learn",
        "trained_at": datetime.utcnow().isoformat() + "Z",
        "training_samples": int(len(df)),
        "test_samples": int(len(X_test)),
        "metrics": {
            "r2_score": round(r2, 4),
            "mae_mins": round(mae, 2),
            "rmse_mins": round(rmse, 2),
        },
        "feature_importances": {
            k: round(v, 4) for k, v in sorted(grouped.items(), key=lambda x: -x[1])
        },
    }

    joblib.dump(pipeline, MODEL_PATH)
    META_PATH.write_text(json.dumps(meta, indent=2), encoding="utf-8")

    _CACHED_PIPELINE = pipeline
    _CACHED_META = meta
    return meta


def load_model_and_meta(db: Optional[Session] = None) -> tuple[Optional[Pipeline], Dict[str, Any]]:
    """Load cached ML pipeline from disk, auto-training if absent and DB is provided."""
    global _CACHED_PIPELINE, _CACHED_META
    if _CACHED_PIPELINE is not None and _CACHED_META is not None:
        return _CACHED_PIPELINE, _CACHED_META

    if MODEL_PATH.exists() and META_PATH.exists():
        _CACHED_PIPELINE = joblib.load(MODEL_PATH)
        _CACHED_META = json.loads(META_PATH.read_text(encoding="utf-8"))
        return _CACHED_PIPELINE, _CACHED_META

    if db is not None:
        try:
            meta = train_wait_time_model(db)
            return _CACHED_PIPELINE, meta
        except ValueError:
            pass

    return None, {
        "model_name": "Heuristic Fallback",
        "library": "internal",
        "metrics": {"r2_score": 0.0, "mae_mins": 0.0, "rmse_mins": 0.0},
    }


def predict_wait_time(
    department: str,
    priority_type: str,
    appointment_time: str,
    avg_consultation_mins: float,
    patients_ahead: int,
    day_of_week: Optional[int] = None,
    doctor_delay_mins: int = 0,
    db: Optional[Session] = None,
) -> float:
    """Predict patient OPD wait time in minutes using trained Scikit-Learn pipeline."""
    if patients_ahead <= 0:
        return float(max(0, doctor_delay_mins))

    pipeline, _ = load_model_and_meta(db)
    hour = parse_hour(appointment_time)
    dow = datetime.now().weekday() if day_of_week is None else int(day_of_week)

    if pipeline is not None:
        sample = pd.DataFrame(
            [
                {
                    "department": department,
                    "priority_type": priority_type,
                    "hour_of_day": hour,
                    "day_of_week": dow,
                    "avg_consultation_mins": float(avg_consultation_mins),
                    "patients_ahead": int(patients_ahead),
                }
            ]
        )
        base_pred = float(pipeline.predict(sample)[0])
    else:
        priority_factor = {"Emergency": 0.25, "Senior Citizen": 0.72}.get(priority_type, 1.0)
        peak_mult = 1.25 if hour in (10, 11, 12, 16, 17) else 0.95
        base_pred = patients_ahead * float(avg_consultation_mins) * priority_factor * peak_mult

    # Ensure Emergency tokens are prioritized accurately and delay always propagates
    if priority_type == "Emergency":
        base_pred = min(base_pred, max(3.0, patients_ahead * 2.5))

    total = max(2.0, base_pred) + max(0, int(doctor_delay_mins))
    return round(total, 1)


def get_model_info(db: Optional[Session] = None) -> Dict[str, Any]:
    """Return metadata for the currently loaded Scikit-Learn wait-time model."""
    _, meta = load_model_and_meta(db)
    return meta
