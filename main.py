"""Root ASGI shim so `uvicorn main:app` works from the repository root on Render."""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

_spec = importlib.util.spec_from_file_location("careplus_backend_main", BACKEND_DIR / "main.py")
if _spec is None or _spec.loader is None:
    raise RuntimeError("Could not load backend/main.py")

_backend_main = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_backend_main)

app = _backend_main.app
