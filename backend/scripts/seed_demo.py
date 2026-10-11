"""Seed 12 months of demo data so the History tab and anomaly detection have something to show.

Usage (from the backend folder):  python -m scripts.seed_demo
The data is synthetic and for demonstration only.
"""

from __future__ import annotations

import random

from app import db
from app.forecast import add_months
from app.schemas import RawAssessment
from app.service import assess_raw

INSTITUTION = "Demo Engineering College"
START = "2025-10"
OCCUPANTS = 4200


def month_payload(i: int, rng: random.Random) -> RawAssessment:
    progress = i / 11  # sustainability programmes gradually take effect
    jitter = lambda pct: 1 + rng.uniform(-pct, pct)  # noqa: E731

    electricity = 4200 * 24 * (1 - 0.18 * progress) * jitter(0.04)
    if i == 8:  # injected anomaly: unusually high consumption (e.g. a faulty meter)
        electricity *= 1.9
    renewable = electricity * (0.10 + 0.30 * progress) * jitter(0.05)
    waste = OCCUPANTS * 0.11 * 30 * jitter(0.05)

    return RawAssessment(
        institution=INSTITUTION,
        period=add_months(START, i),
        occupants=OCCUPANTS,
        electricity_kwh=round(electricity),
        renewable_kwh=round(min(renewable, electricity)),
        water_kl=round(OCCUPANTS * 0.080 * 30 * (1 - 0.15 * progress) * jitter(0.04)),
        waste_kg=round(waste),
        recycled_kg=round(waste * (0.25 + 0.35 * progress) * jitter(0.05)),
        paper_reams=round(OCCUPANTS * 90 / 500 * (1 - 0.30 * progress) * jitter(0.06)),
        green_cover_pct=round(14 + 6 * progress, 1),
    )


def main() -> None:
    db.init_db()
    rng = random.Random(42)
    for i in range(12):
        result = assess_raw(month_payload(i, rng))
        flag = "  <-- anomaly flagged" if result["anomalies"] else ""
        print(f"{result['period']}  eco_score={result['eco_score']:5.1f}  {result['category']}{flag}")
    print(f"\nSeeded '{INSTITUTION}'. Select it in the History tab.")


if __name__ == "__main__":
    main()
