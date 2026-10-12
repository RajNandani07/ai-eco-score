import os
import sys
import tempfile

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


@pytest.fixture()
def client(monkeypatch):
    """TestClient backed by a fresh temporary SQLite file."""
    from fastapi.testclient import TestClient

    from app import config

    with tempfile.TemporaryDirectory() as tmp:
        monkeypatch.setattr(config, "DB_PATH", os.path.join(tmp, "test.db"))
        from app.main import app

        with TestClient(app) as c:
            assert c.post("/api/auth/demo-login", json={"username": "demo@ecoscore.local", "password": "demo123"}).status_code == 200
            yield c


def raw_payload(**overrides):
    base = {
        "institution": "Test College",
        "period": "2026-01",
        "occupants": 1000,
        "electricity_kwh": 20000,
        "renewable_kwh": 5000,
        "water_kl": 2400,
        "waste_kg": 3000,
        "recycled_kg": 1500,
        "paper_reams": 100,
        "green_cover_pct": 20,
    }
    base.update(overrides)
    return base
