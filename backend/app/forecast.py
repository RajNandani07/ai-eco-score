"""Simple linear-trend forecast of the Eco Score."""

from __future__ import annotations

import numpy as np

MIN_POINTS = 3
STABLE_SLOPE = 0.5  # score points per month


def add_months(period: str, n: int) -> str:
    year, month = (int(p) for p in period.split("-"))
    index = year * 12 + (month - 1) + n
    return f"{index // 12:04d}-{index % 12 + 1:02d}"


def forecast_scores(points: list[tuple[str, float]], horizon: int = 3) -> dict | None:
    """Fit a straight line to ``(period, eco_score)`` points sorted by period.

    Returns ``None`` when there are fewer than ``MIN_POINTS`` months. This is a
    deliberately simple trend line, not a seasonal model.
    """
    if len(points) < MIN_POINTS:
        return None
    scores = np.array([s for _, s in points], dtype=float)
    x = np.arange(len(scores), dtype=float)
    slope, intercept = np.polyfit(x, scores, 1)

    last_period = points[-1][0]
    projected = []
    for step in range(1, horizon + 1):
        value = float(np.clip(intercept + slope * (len(scores) - 1 + step), 0.0, 100.0))
        projected.append({"period": add_months(last_period, step), "eco_score": round(value, 1)})

    if slope > STABLE_SLOPE:
        trend = "improving"
    elif slope < -STABLE_SLOPE:
        trend = "declining"
    else:
        trend = "stable"
    return {"slope_per_month": round(float(slope), 2), "trend": trend, "projected": projected}
