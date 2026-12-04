"""Backend application package for Clash of Clans AI War Room."""

import sys
from pathlib import Path

# Ensure the repository root (containing the shared `agents` package) is importable
# even when Uvicorn or Python is invoked from inside `backend/`.
_PROJECT_ROOT = str(Path(__file__).resolve().parents[2])
if _PROJECT_ROOT not in sys.path:
    sys.path.insert(0, _PROJECT_ROOT)
