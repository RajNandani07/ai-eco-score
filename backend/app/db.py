"""Tiny SQLite persistence layer (standard library only)."""

from __future__ import annotations

import json
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone

from . import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS assessments (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    institution TEXT NOT NULL,
    period      TEXT NOT NULL,
    raw         TEXT NOT NULL,
    metrics     TEXT NOT NULL,
    scores      TEXT NOT NULL,
    eco_score   REAL NOT NULL,
    category    TEXT NOT NULL,
    created_at  TEXT NOT NULL,
    UNIQUE (institution, period)
);
"""


@contextmanager
def connect():
    path = config.DB_PATH
    if path != ":memory:":
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    with connect() as conn:
        conn.executescript(SCHEMA)


def upsert_assessment(
    *, institution: str, period: str, raw: dict, metrics: dict,
    scores: dict, eco_score: float, category: str,
) -> int:
    """Insert or replace the assessment for (institution, period); return its id."""
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with connect() as conn:
        conn.execute(
            """
            INSERT INTO assessments
                (institution, period, raw, metrics, scores, eco_score, category, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (institution, period) DO UPDATE SET
                raw = excluded.raw, metrics = excluded.metrics, scores = excluded.scores,
                eco_score = excluded.eco_score, category = excluded.category,
                created_at = excluded.created_at
            """,
            (institution, period, json.dumps(raw), json.dumps(metrics),
             json.dumps(scores), eco_score, category, now),
        )
        row = conn.execute(
            "SELECT id FROM assessments WHERE institution = ? AND period = ?",
            (institution, period),
        ).fetchone()
        return int(row["id"])


def list_records(institution: str) -> list[dict]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT * FROM assessments WHERE institution = ? ORDER BY period ASC",
            (institution,),
        ).fetchall()
    return [
        {
            "id": r["id"],
            "institution": r["institution"],
            "period": r["period"],
            "eco_score": r["eco_score"],
            "category": r["category"],
            "scores": json.loads(r["scores"]),
            "metrics": json.loads(r["metrics"]),
        }
        for r in rows
    ]


def history_metrics(institution: str, exclude_period: str | None = None) -> list[dict]:
    """Per-person metrics of past months, used as the anomaly-detection baseline."""
    return [
        r["metrics"]
        for r in list_records(institution)
        if r["period"] != exclude_period
    ]


def list_institutions() -> list[str]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT DISTINCT institution FROM assessments ORDER BY institution COLLATE NOCASE"
        ).fetchall()
    return [r["institution"] for r in rows]


def delete_assessment(assessment_id: int) -> bool:
    with connect() as conn:
        cur = conn.execute("DELETE FROM assessments WHERE id = ?", (assessment_id,))
        return cur.rowcount > 0
