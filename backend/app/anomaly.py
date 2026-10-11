"""AI/ML analysis of an institution's own history.

* Univariate: robust z-score (median / MAD) per indicator, so one earlier
  spike does not distort the baseline.
* Multivariate: Isolation Forest over all indicators together, used once
  enough months of history exist.

Both only compare an institution against *itself*; they flag unusual months,
not "bad" performance (that is the job of the score).
"""

from __future__ import annotations

import numpy as np

from .config import (
    INDICATOR_KEYS,
    INDICATOR_MAP,
    MIN_HISTORY_FOR_DETREND,
    MIN_HISTORY_FOR_ISOLATION_FOREST,
    MIN_HISTORY_FOR_ZSCORE,
    MIN_RELATIVE_DEVIATION,
    ROBUST_Z_THRESHOLD,
)


def _robust_z(history: np.ndarray, value: float) -> tuple[float, float] | None:
    """Return ``(z, median)`` or ``None`` when the history has no spread."""
    median = float(np.median(history))
    mad = float(np.median(np.abs(history - median)))
    if mad > 0:
        return 0.6745 * (value - median) / mad, median
    mean_ad = float(np.mean(np.abs(history - median)))
    if mean_ad > 0:
        return (value - median) / (1.253314 * mean_ad), median
    return None


def _detrended_z(series: np.ndarray, value: float) -> tuple[float, float] | None:
    """Robust z-score of ``value`` against the linear trend of ``series``.

    A steadily improving institution should not have every month flagged just
    because it differs from the all-time median, so the trend is removed first.
    Returns ``(z, expected_value)``.
    """
    x = np.arange(len(series), dtype=float)
    slope, intercept = np.polyfit(x, series, 1)
    residuals = series - (intercept + slope * x)
    expected = float(intercept + slope * len(series))
    resid_median = float(np.median(residuals))
    mad = float(np.median(np.abs(residuals - resid_median)))
    # Floor the spread so a near-perfect line does not make tiny noise look extreme.
    scale = max(mad, 0.02 * abs(float(np.median(series))), 1e-9)
    return 0.6745 * (value - expected - resid_median) / scale, expected


def detect_anomalies(history: list[dict[str, float]], current: dict[str, float]) -> list[dict]:
    """Flag indicators whose current value is far from the institution's usual range."""
    if len(history) < MIN_HISTORY_FOR_ZSCORE:
        return []
    found = []
    for key in INDICATOR_KEYS:
        series = np.array([h[key] for h in history if key in h], dtype=float)
        if len(series) < MIN_HISTORY_FOR_ZSCORE:
            continue
        if len(series) >= MIN_HISTORY_FOR_DETREND:
            result = _detrended_z(series, current[key])
        else:
            result = _robust_z(series, current[key])
        if result is None:
            continue
        z, median = result
        relative_dev = abs(current[key] - median) / abs(median) if median else float("inf")
        if abs(z) >= ROBUST_Z_THRESHOLD and relative_dev >= MIN_RELATIVE_DEVIATION:
            direction = "high" if z > 0 else "low"
            label = INDICATOR_MAP[key].label
            found.append(
                {
                    "indicator": key,
                    "label": label,
                    "value": round(current[key], 2),
                    "typical": round(median, 2),
                    "z_score": round(float(z), 2),
                    "direction": direction,
                    "message": (
                        f"{label} is unusually {direction} compared with this "
                        f"institution's history ({current[key]:.1f} vs typical "
                        f"{median:.1f} {INDICATOR_MAP[key].unit}). Check for a "
                        "meter fault, data-entry error or a genuine event."
                    ),
                }
            )
    return found


def multivariate_anomaly(
    history: list[dict[str, float]], current: dict[str, float]
) -> bool | None:
    """True/False from an Isolation Forest, or ``None`` if there is too little history."""
    if len(history) < MIN_HISTORY_FOR_ISOLATION_FOREST:
        return None
    try:
        from sklearn.ensemble import IsolationForest
    except ImportError:  # scikit-learn is optional at runtime
        return None

    train = np.array([[h[k] for k in INDICATOR_KEYS] for h in history], dtype=float)
    # Scale each column so no unit dominates the forest's splits.
    mean, std = train.mean(axis=0), train.std(axis=0)
    std[std == 0] = 1.0
    model = IsolationForest(n_estimators=100, contamination="auto", random_state=0)
    model.fit((train - mean) / std)
    point = (np.array([[current[k] for k in INDICATOR_KEYS]], dtype=float) - mean) / std
    return bool(model.predict(point)[0] == -1)
