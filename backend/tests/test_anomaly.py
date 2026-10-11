import numpy as np

from app.anomaly import detect_anomalies, multivariate_anomaly
from app.config import INDICATOR_KEYS


def metrics(**over):
    base = {k: 30.0 for k in INDICATOR_KEYS}
    base.update(over)
    return base


def history(n, electricity_values=None):
    vals = electricity_values or [20 + (i % 3) for i in range(n)]
    return [metrics(electricity=v, water=60 + (i % 2)) for i, v in enumerate(vals)]


def test_no_anomaly_with_too_little_history():
    assert detect_anomalies(history(3), metrics(electricity=500)) == []


def test_spike_is_flagged():
    found = detect_anomalies(history(8), metrics(electricity=45, water=60))
    assert [a["indicator"] for a in found] == ["electricity"]
    assert found[0]["direction"] == "high"


def test_normal_month_is_not_flagged():
    assert detect_anomalies(history(8), metrics(electricity=21, water=60)) == []


def test_constant_history_does_not_crash():
    flat = [metrics() for _ in range(6)]
    assert detect_anomalies(flat, metrics(electricity=31)) == []


def test_multivariate_none_when_history_short():
    assert multivariate_anomaly(history(5), metrics()) is None


def test_multivariate_flags_outlier_and_accepts_normal():
    # Realistic history: every indicator varies a little around its own centre.
    rng = np.random.default_rng(0)
    centre = {k: 20.0 + 5 * i for i, k in enumerate(INDICATOR_KEYS)}
    h = [{k: float(c + rng.normal(0, 1.0)) for k, c in centre.items()} for _ in range(36)]

    assert multivariate_anomaly(h, dict(centre)) is False
    outlier = {k: c * 3 for k, c in centre.items()}
    assert multivariate_anomaly(h, outlier) is True
