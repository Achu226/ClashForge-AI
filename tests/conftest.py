"""Pytest fixtures isolating SQLite DB and uploads per test run."""

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

PROJECT_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = PROJECT_ROOT / "backend"
for path in (str(PROJECT_ROOT), str(BACKEND_DIR)):
    if path not in sys.path:
        sys.path.insert(0, path)

from app.api.deps import get_repository  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.main import create_app  # noqa: E402


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """Provide an isolated FastAPI TestClient backed by a temporary SQLite DB and upload dir."""
    monkeypatch.setenv("COC_AI_MODE", "mock")
    monkeypatch.setenv("WAR_ROOM_DB_PATH", str(tmp_path / "test_war_room.db"))
    monkeypatch.setenv("WAR_ROOM_UPLOAD_DIR", str(tmp_path / "uploads"))
    monkeypatch.setenv("WAR_ROOM_SAMPLES_DIR", str(tmp_path / "samples"))
    for name in ("SUPABASE_URL", "SUPABASE_SECRET_KEY", "FIREBASE_PROJECT_ID"):  # never the real ones from .env
        monkeypatch.setenv(name, "")

    get_settings.cache_clear()
    get_repository.cache_clear()

    app = create_app()
    with TestClient(app) as test_client:
        yield test_client

    get_settings.cache_clear()
    get_repository.cache_clear()
