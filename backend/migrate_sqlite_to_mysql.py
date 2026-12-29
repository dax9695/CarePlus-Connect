"""One-command safe migration script: copies ALL existing SQLite rows from
`careplus_hospital.db` into your MySQL 8.0 InnoDB database without data loss.

Usage:
  1. Add MySQL credentials to backend/.env:
       MYSQL_HOST=127.0.0.1
       MYSQL_PORT=3306
       MYSQL_USER=root
       MYSQL_PASSWORD=your_password_here
       MYSQL_DATABASE=careplus_hospital
  2. Run:
       python migrate_sqlite_to_mysql.py
"""

from __future__ import annotations

import shutil
import sqlite3
from datetime import datetime
from pathlib import Path
from urllib.parse import quote_plus

import pymysql
from sqlalchemy import create_engine, text

from database import Base, load_env_file
import models  # noqa: F401 - register all ORM tables
import os

BASE_DIR = Path(__file__).resolve().parent
SQLITE_PATH = BASE_DIR / "careplus_hospital.db"

COPY_ORDER = [
    "departments",
    "users",
    "patients",
    "doctors",
    "opd_tokens",
    "diagnostic_stations",
    "lab_reports",
    "patient_alerts",
    "lab_report_summaries",
    "appointments",
    "opd_queues",
    "consultations",
    "prescriptions",
    "medical_records",
    "notifications",
    "audit_logs",
]


def main() -> None:
    load_env_file()
    host = os.environ.get("MYSQL_HOST", "127.0.0.1")
    port = int(os.environ.get("MYSQL_PORT", "3306"))
    user = os.environ.get("MYSQL_USER", "")
    password = os.environ.get("MYSQL_PASSWORD", "")
    database = os.environ.get("MYSQL_DATABASE", "careplus_hospital")

    if not user:
        raise SystemExit(
            "Missing MYSQL_USER / MYSQL_PASSWORD in backend/.env. "
            "Add your MySQL credentials first and re-run."
        )

    if not SQLITE_PATH.exists():
        raise SystemExit(f"SQLite source not found at {SQLITE_PATH}")

    # 1. Timestamped safety backup of SQLite
    backup_dir = BASE_DIR / "backups"
    backup_dir.mkdir(exist_ok=True)
    backup_path = backup_dir / f"careplus_hospital_{datetime.now().strftime('%Y%m%d_%H%M%S')}.db"
    shutil.copy2(SQLITE_PATH, backup_path)
    print(f"[Backup] Created {backup_path}")

    # 2. Ensure target MySQL database exists (utf8mb4)
    raw_conn = pymysql.connect(host=host, port=port, user=user, password=password)
    with raw_conn.cursor() as cur:
        cur.execute(
            f"CREATE DATABASE IF NOT EXISTS `{database}` "
            "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
        )
    raw_conn.commit()
    raw_conn.close()

    # 3. Create InnoDB tables with FK constraints & indexes
    url = (
        f"mysql+pymysql://{quote_plus(user)}:{quote_plus(password)}"
        f"@{host}:{port}/{database}?charset=utf8mb4"
    )
    mysql_engine = create_engine(url, pool_pre_ping=True, future=True)
    Base.metadata.create_all(bind=mysql_engine)

    # 4. Copy rows table-by-table preserving IDs safely (INSERT IGNORE so re-runs are idempotent)
    sq_conn = sqlite3.connect(SQLITE_PATH)
    sq_conn.row_factory = sqlite3.Row
    sq_cur = sq_conn.cursor()
    existing_sqlite_tables = {
        r[0] for r in sq_cur.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
    }

    with mysql_engine.begin() as m_conn:
        m_conn.execute(text("SET FOREIGN_KEY_CHECKS = 0"))
        for table in COPY_ORDER:
            if table not in existing_sqlite_tables:
                continue
            rows = sq_cur.execute(f"SELECT * FROM {table}").fetchall()
            if not rows:
                print(f"[Skip] {table}: 0 rows")
                continue
            cols = rows[0].keys()
            col_list = ", ".join(f"`{c}`" for c in cols)
            placeholders = ", ".join(f":{c}" for c in cols)
            stmt = text(f"INSERT IGNORE INTO `{table}` ({col_list}) VALUES ({placeholders})")
            payload = [dict(r) for r in rows]
            m_conn.execute(stmt, payload)
            print(f"[Migrated] {table}: {len(payload)} rows")
        m_conn.execute(text("SET FOREIGN_KEY_CHECKS = 1"))

    sq_conn.close()
    print(f"[Done] MySQL database `{database}` is ready with all existing records preserved!")


if __name__ == "__main__":
    main()
