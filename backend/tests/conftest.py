"""Pytest fixtures with isolated temporary SQLite database and upload storage."""

import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Ensure backend/ is on sys.path
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


@pytest.fixture(scope="session")
def test_env(tmp_path_factory):
    """Configure isolated database and storage directories for tests."""
    tmp_dir = tmp_path_factory.mktemp("analytics_test")
    os.environ["APP_ENV"] = "test"
    os.environ["DATABASE_URL"] = f"sqlite:///{tmp_dir}/test.db"
    os.environ["UPLOAD_DIR"] = str(tmp_dir / "uploads")
    os.environ["REPORTS_DIR"] = str(tmp_dir / "reports")
    os.environ["SECRET_KEY"] = "test-secret-key-at-least-32-characters-long"
    os.environ["GEMINI_API_KEY"] = ""

    from app.core.config import get_settings

    get_settings.cache_clear()
    return tmp_dir


@pytest.fixture(scope="session")
def client(test_env):
    """Create a FastAPI TestClient with initialized schema."""
    from app.database.session import init_db
    from app.main import app

    init_db()
    with TestClient(app) as c:
        yield c


@pytest.fixture(autouse=True)
def reset_limits():
    """Reset rate limiter between tests."""
    from app.core.rate_limit import rate_limiter

    rate_limiter.reset()
