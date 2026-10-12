"""Persistence layer for SQLite or PostgreSQL."""

from __future__ import annotations

import json
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone

import psycopg
from psycopg.rows import dict_row

from . import config

SCHEMA_SQLITE = """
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

SCHEMA_POSTGRES = """
CREATE TABLE IF NOT EXISTS assessments (
    id          BIGSERIAL PRIMARY KEY,
    institution TEXT NOT NULL,
    period      TEXT NOT NULL,
    raw        JSONB NOT NULL,
    metrics    JSONB NOT NULL,
    scores     JSONB NOT NULL,
    eco_score  DOUBLE PRECISION NOT NULL,
    category   TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (institution, period)
);
"""


class PostgresConnection:
    def __init__(self, conn):
        self._conn = conn
        self._cursor = conn.cursor(row_factory=dict_row)

    def execute(self, query, params=()):
        return self._cursor.execute(query, params)

    def executescript(self, script):
        for statement in [part.strip() for part in script.split(";") if part.strip()]:
            self._cursor.execute(statement)

    def fetchone(self):
        return self._cursor.fetchone()

    def fetchall(self):
        return self._cursor.fetchall()

    @property
    def rowcount(self):
        return self._cursor.rowcount

    def commit(self):
        self._conn.commit()

    def rollback(self):
        self._conn.rollback()

    def close(self):
        try:
            self._cursor.close()
        finally:
            self._conn.close()


def is_postgres_url(url: str | None) -> bool:
    return bool(url and url.startswith(("postgresql://", "postgresql+psycopg://", "postgres://")))


@contextmanager
def connect():
    db_url = config.DB_URL
    if is_postgres_url(db_url):
        conn = psycopg.connect(db_url, autocommit=False)
        wrapped = PostgresConnection(conn)
        try:
            yield wrapped
            wrapped.commit()
        except Exception:
            wrapped.rollback()
            raise
        finally:
            wrapped.close()
        return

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
    schema = SCHEMA_POSTGRES if is_postgres_url(config.DB_URL) else SCHEMA_SQLITE
    with connect() as conn:
        conn.executescript(schema)


def upsert_assessment(
    *, institution: str, period: str, raw: dict, metrics: dict,
    scores: dict, eco_score: float, category: str,
) -> int:
    """Insert or replace the assessment for (institution, period); return its id."""
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with connect() as conn:
        if is_postgres_url(config.DB_URL):
            row = conn.execute(
                """
                INSERT INTO assessments
                    (institution, period, raw, metrics, scores, eco_score, category, created_at)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (institution, period) DO UPDATE SET
                    raw = excluded.raw, metrics = excluded.metrics, scores = excluded.scores,
                    eco_score = excluded.eco_score, category = excluded.category,
                    created_at = excluded.created_at
                RETURNING id
                """,
                (institution, period, json.dumps(raw), json.dumps(metrics),
                 json.dumps(scores), eco_score, category, now),
            ).fetchone()
            return int(row["id"])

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
        if is_postgres_url(config.DB_URL):
            rows = conn.execute(
                "SELECT * FROM assessments WHERE institution = %s ORDER BY period ASC",
                (institution,),
            ).fetchall()
        else:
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
            "scores": json.loads(r["scores"]) if isinstance(r["scores"], str) else r["scores"],
            "metrics": json.loads(r["metrics"]) if isinstance(r["metrics"], str) else r["metrics"],
        }
        for r in rows
    ]


def get_assessment(assessment_id: int) -> dict | None:
    with connect() as conn:
        placeholder = "%s" if is_postgres_url(config.DB_URL) else "?"
        row = conn.execute(f"SELECT * FROM assessments WHERE id = {placeholder}", (assessment_id,)).fetchone()
    if row is None:
        return None
    return {
        key: json.loads(row[key]) if key in {"raw", "metrics", "scores"} and isinstance(row[key], str) else row[key]
        for key in row.keys()
    }


def history_metrics(institution: str, exclude_period: str | None = None) -> list[dict]:
    """Per-person metrics of past months, used as the anomaly-detection baseline."""
    return [
        r["metrics"]
        for r in list_records(institution)
        if r["period"] != exclude_period
    ]


def list_institutions() -> list[str]:
    with connect() as conn:
        if is_postgres_url(config.DB_URL):
            rows = conn.execute(
                "SELECT DISTINCT institution FROM assessments ORDER BY institution ASC"
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT DISTINCT institution FROM assessments ORDER BY institution COLLATE NOCASE"
            ).fetchall()
    return [r["institution"] for r in rows]


def delete_assessment(assessment_id: int) -> bool:
    with connect() as conn:
        if is_postgres_url(config.DB_URL):
            cur = conn.execute("DELETE FROM assessments WHERE id = %s", (assessment_id,))
        else:
            cur = conn.execute("DELETE FROM assessments WHERE id = ?", (assessment_id,))
        return cur.rowcount > 0
