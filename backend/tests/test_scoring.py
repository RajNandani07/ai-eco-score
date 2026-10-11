import pytest

from app.config import DEFAULT_WEIGHTS, INDICATOR_KEYS
from app.forecast import add_months, forecast_scores
from app.recommendations import build_recommendations
from app.schemas import RawAssessment
from app.scoring import (
    categorize,
    compute_eco_score,
    derive_metrics,
    normalize,
    resolve_weights,
    score_metrics,
)
from tests.conftest import raw_payload


def test_default_weights_sum_to_one():
    assert sum(DEFAULT_WEIGHTS.values()) == pytest.approx(1.0)


@pytest.mark.parametrize(
    "value,best,worst,expected",
    [
        (8, 8, 60, 100),    # lower-is-better, at best
        (60, 8, 60, 0),     # lower-is-better, at worst
        (34, 8, 60, 50),    # lower-is-better, midpoint
        (1, 8, 60, 100),    # better than best -> clamped
        (500, 8, 60, 0),    # worse than worst -> clamped
        (0, 75, 0, 0),      # higher-is-better, at worst
        (75, 75, 0, 100),   # higher-is-better, at best
        (37.5, 75, 0, 50),  # higher-is-better, midpoint
    ],
)
def test_normalize(value, best, worst, expected):
    assert normalize(value, best, worst) == pytest.approx(expected)


def test_normalize_rejects_equal_benchmarks():
    with pytest.raises(ValueError):
        normalize(1, 5, 5)


@pytest.mark.parametrize(
    "score,label",
    [(100, "Excellent"), (80, "Excellent"), (79.9, "Good"), (60, "Good"),
     (59.9, "Moderate"), (40, "Moderate"), (39.9, "Needs Improvement"), (0, "Needs Improvement")],
)
def test_categories(score, label):
    assert categorize(score) == label


def test_eco_score_is_weighted_sum():
    scores = {k: 50.0 for k in INDICATOR_KEYS}
    assert compute_eco_score(scores, resolve_weights(None)) == 50.0
    scores["electricity"] = 100.0
    expected = round(50 + DEFAULT_WEIGHTS["electricity"] * 50, 1)
    assert compute_eco_score(scores, resolve_weights(None)) == expected


def test_custom_weights_are_renormalised():
    w = resolve_weights({"electricity": 3.0})
    assert sum(w.values()) == pytest.approx(1.0)
    assert w["electricity"] > DEFAULT_WEIGHTS["electricity"]


def test_derive_metrics_per_person_values():
    raw = RawAssessment(**raw_payload())
    metrics, estimated = derive_metrics(raw)
    assert metrics["electricity"] == pytest.approx(20.0)           # 20000 / 1000
    assert metrics["renewable_energy"] == pytest.approx(25.0)      # 5000 / 20000
    assert metrics["water"] == pytest.approx(2400 * 1000 / 1000 / 31)
    assert metrics["recycling"] == pytest.approx(50.0)
    assert metrics["paper"] == pytest.approx(50.0)                 # 100 * 500 / 1000
    assert estimated is True
    # (20000-5000)*0.71 + 1500*0.5 = 11400 kg over 1000 people
    assert metrics["carbon"] == pytest.approx(11.4)


def test_supplied_carbon_overrides_estimate():
    raw = RawAssessment(**raw_payload(carbon_tco2e=10))
    metrics, estimated = derive_metrics(raw)
    assert estimated is False
    assert metrics["carbon"] == pytest.approx(10.0)


def test_scores_stay_in_range():
    raw = RawAssessment(**raw_payload())
    scores = score_metrics(derive_metrics(raw)[0])
    assert all(0 <= s <= 100 for s in scores.values())


def test_recommendations_ordered_by_potential_gain():
    scores = {k: 90.0 for k in INDICATOR_KEYS}
    scores["electricity"] = 10.0   # weight .15 -> gain 13.5
    scores["paper"] = 0.0          # weight .05 -> gain 5
    recs = build_recommendations(scores, resolve_weights(None))
    assert [r["indicator"] for r in recs] == ["electricity", "paper"]
    assert recs[0]["priority"] == "high"


def test_no_recommendations_when_everything_is_good():
    scores = {k: 85.0 for k in INDICATOR_KEYS}
    assert build_recommendations(scores, resolve_weights(None)) == []


def test_add_months_rolls_over_year():
    assert add_months("2026-11", 3) == "2027-02"
    assert add_months("2026-01", 0) == "2026-01"


def test_forecast_needs_three_points():
    assert forecast_scores([("2026-01", 50), ("2026-02", 55)]) is None


def test_forecast_detects_improving_trend():
    pts = [(add_months("2026-01", i), 50 + 2 * i) for i in range(6)]
    f = forecast_scores(pts)
    assert f["trend"] == "improving"
    assert f["slope_per_month"] == pytest.approx(2.0)
    assert f["projected"][0] == {"period": "2026-07", "eco_score": 62.0}


def test_forecast_is_clamped_to_100():
    pts = [(add_months("2026-01", i), 90 + 4 * i) for i in range(3)]
    assert all(p["eco_score"] <= 100 for p in forecast_scores(pts)["projected"])
