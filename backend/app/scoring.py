"""Normalisation and weighted Eco Score computation (Eco Score = sum(Wi * Si))."""

from __future__ import annotations

import calendar

from .config import (
    CATEGORIES,
    DEFAULT_WEIGHTS,
    GRID_EMISSION_FACTOR,
    INDICATOR_KEYS,
    INDICATOR_MAP,
    LANDFILL_EMISSION_FACTOR,
    SHEETS_PER_REAM,
)


def days_in_period(period: str) -> int:
    year, month = (int(p) for p in period.split("-"))
    return calendar.monthrange(year, month)[1]


def normalize(value: float, best: float, worst: float) -> float:
    """Linearly map ``value`` to 0-100, where ``best`` -> 100 and ``worst`` -> 0.

    Works for both directions (lower-is-better and higher-is-better) and clamps
    values that fall outside the benchmark range.
    """
    if best == worst:
        raise ValueError("best and worst benchmarks must differ")
    score = (value - worst) / (best - worst) * 100.0
    return max(0.0, min(100.0, score))


def derive_metrics(raw) -> tuple[dict[str, float], bool]:
    """Convert raw institutional totals into comparable per-person metrics.

    Returns ``(metrics, carbon_was_estimated)``.
    """
    people = raw.occupants
    days = days_in_period(raw.period)

    renewable_share = min(100.0, raw.renewable_kwh / raw.electricity_kwh * 100.0)
    grid_kwh = max(0.0, raw.electricity_kwh - raw.renewable_kwh)

    if raw.carbon_tco2e is not None:
        carbon_kg = raw.carbon_tco2e * 1000.0
        estimated = False
    else:
        landfilled_kg = max(0.0, raw.waste_kg - raw.recycled_kg)
        carbon_kg = grid_kwh * GRID_EMISSION_FACTOR + landfilled_kg * LANDFILL_EMISSION_FACTOR
        estimated = True

    metrics = {
        "electricity": raw.electricity_kwh / people,
        "renewable_energy": renewable_share,
        "water": raw.water_kl * 1000.0 / people / days,
        "waste": raw.waste_kg * 1000.0 / people / days,
        "recycling": raw.recycled_kg / raw.waste_kg * 100.0,
        "paper": raw.paper_reams * SHEETS_PER_REAM / people,
        "green_cover": raw.green_cover_pct,
        "carbon": carbon_kg / people,
    }
    return metrics, estimated


def score_metrics(metrics: dict[str, float]) -> dict[str, float]:
    """Normalise each per-person metric to a 0-100 indicator score."""
    return {
        key: normalize(metrics[key], INDICATOR_MAP[key].best, INDICATOR_MAP[key].worst)
        for key in INDICATOR_KEYS
    }


def resolve_weights(custom: dict[str, float] | None) -> dict[str, float]:
    """Return weights that sum to 1. Missing keys fall back to the defaults."""
    weights = dict(DEFAULT_WEIGHTS)
    if custom:
        weights.update(custom)
    total = sum(weights.values())
    if total <= 0:
        raise ValueError("weights must sum to a positive number")
    return {k: v / total for k, v in weights.items()}


def compute_eco_score(scores: dict[str, float], weights: dict[str, float]) -> float:
    """Weighted sum of indicator scores on a 0-100 scale."""
    return round(sum(weights[k] * scores[k] for k in INDICATOR_KEYS), 1)


def categorize(eco_score: float) -> str:
    for minimum, label in CATEGORIES:
        if eco_score >= minimum:
            return label
    return CATEGORIES[-1][1]
