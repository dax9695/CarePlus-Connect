"""Database configuration supporting MySQL 8.0 (InnoDB + PyMySQL) and existing SQLite DB."""

from __future__ import annotations

import os
from pathlib import Path
from urllib.parse import quote_plus

from sqlalchemy import create_engine, event
from sqlalchemy.orm import declarative_base, sessionmaker

BASE_DIR = Path(__file__).resolve().parent
ENV_PATH = BASE_DIR / ".env"
SQLITE_DB_PATH = BASE_DIR / "careplus_hospital.db"


def load_env_file() -> None:
    """Load key=value pairs from backend/.env into os.environ without overwriting existing."""
    if not ENV_PATH.exists():
        return
    for raw_line in ENV_PATH.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


load_env_file()


def resolve_database_url() -> tuple[str, str]:
    """
    Prefer explicit DATABASE_URL or MYSQL_* environment variables for MySQL 8.0.
    Falls back cleanly to the existing local SQLite database so existing records
    remain intact until MySQL credentials are supplied in backend/.env.
    """
    explicit = os.environ.get("DATABASE_URL", "").strip()
    if explicit:
        dialect = "mysql" if explicit.startswith("mysql") else "sqlite"
        return explicit, dialect

    mysql_host = os.environ.get("MYSQL_HOST", "").strip()
    mysql_user = os.environ.get("MYSQL_USER", "").strip()
    mysql_pass = os.environ.get("MYSQL_PASSWORD", "")
    mysql_db = os.environ.get("MYSQL_DATABASE", "").strip()
    mysql_port = os.environ.get("MYSQL_PORT", "3306").strip() or "3306"

    if mysql_host and mysql_user and mysql_db:
        encoded_user = quote_plus(mysql_user)
        encoded_pass = quote_plus(mysql_pass)
        url = (
            f"mysql+pymysql://{encoded_user}:{encoded_pass}"
            f"@{mysql_host}:{mysql_port}/{mysql_db}?charset=utf8mb4"
        )
        return url, "mysql"

    return f"sqlite:///{SQLITE_DB_PATH.as_posix()}", "sqlite"


DATABASE_URL, DB_DIALECT = resolve_database_url()
IS_MYSQL = DB_DIALECT == "mysql"

if IS_MYSQL:
    engine = create_engine(
        DATABASE_URL,
        pool_pre_ping=True,
        pool_recycle=1800,
        pool_size=10,
        max_overflow=20,
        future=True,
    )
else:
    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False, "timeout": 30},
        future=True,
    )

    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON;")
        cursor.execute("PRAGMA journal_mode=WAL;")
        cursor.execute("PRAGMA busy_timeout=15000;")
        cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
Base = declarative_base()


def get_db():
    """FastAPI dependency yielding a scoped database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
