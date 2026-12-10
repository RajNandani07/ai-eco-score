import csv
import json

import numpy as np
import pytest
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split

from app import db
from app.ml_scoring import FEATURES, MODEL_PATH, campus_features, load_model, predict_eco_score
from app.schemas import RawAssessment
from app.scoring import compute_eco_score, derive_metrics, resolve_weights, score_metrics
from scripts.train_model import DATASET
from tests.conftest import raw_payload


def notebook_campus():
    return dict(zip(FEATURES, [5500, 440, 45, 72, 68, 52, 2900, 42, 265]))


def test_monthly_totals_map_to_notebook_units():
    people = 5500
    raw = RawAssessment(**raw_payload(
        occupants=people, electricity_kwh=440 * people / 12,
        renewable_kwh=440 * people / 12 * 0.45,
        water_kl=72 * people * 31 / 1000, waste_kg=68 * people / 12,
        recycled_kg=68 * people / 12 * 0.52, paper_reams=2900 * people / 12 / 500,
        green_cover_pct=42, carbon_tco2e=265 * people / 12 / 1000,
    ))
    assert campus_features(raw, derive_metrics(raw)[0]) == pytest.approx(notebook_campus())


@pytest.mark.parametrize("period,days", [("2026-02", 28), ("2028-02", 29), ("2026-04", 30)])
def test_water_conversion_uses_calendar_days(period, days):
    raw = RawAssessment(**raw_payload(period=period, water_kl=72 * 1000 * days / 1000))
    assert campus_features(raw, derive_metrics(raw)[0])["water_litres_per_student_day"] == 72


def test_saved_model_generalizes_on_notebook_holdout():
    with DATASET.open(newline="", encoding="utf-8-sig") as source:
        rows = list(csv.DictReader(source))
    x = np.array([[float(row[key]) for key in FEATURES] for row in rows])
    y = np.array([float(row["eco_score"]) for row in rows])
    classes = ["Needs Improvement", "Moderate", "Good", "Excellent"]
    _, x_test, _, y_test = train_test_split(
        x, y, test_size=0.2, random_state=42,
        stratify=[classes.index(row["level"]) for row in rows],
    )
    predicted = load_model().predict(x_test)
    assert r2_score(y_test, predicted) > 0.98
    assert mean_absolute_error(y_test, predicted) < 1.5
    metadata = json.loads(MODEL_PATH.with_name("model_metadata.json").read_text())
    assert metadata["features"] == list(FEATURES)
    assert metadata["test_mae"] == pytest.approx(mean_absolute_error(y_test, predicted))


def test_prediction_responds_to_campus_measurements():
    baseline = notebook_campus()
    improved = {**baseline, "energy_kwh_per_student_yr": 352, "green_cover_pct": 52}
    assert predict_eco_score(improved) > predict_eco_score(baseline)


def test_raw_api_uses_model_instead_of_weighted_indicators(client):
    raw = RawAssessment(**raw_payload(save=False))
    metrics, _ = derive_metrics(raw)
    result = client.post("/api/assess", json=raw.model_dump()).json()
    expected = predict_eco_score(campus_features(raw, metrics))
    assert result["eco_score"] == expected
    assert result["eco_score"] != compute_eco_score(score_metrics(metrics), resolve_weights(None))


def test_legacy_saved_assessment_retains_original_method(client):
    raw = RawAssessment(**raw_payload())
    metrics, _ = derive_metrics(raw)
    scores = score_metrics(metrics)
    old_score = compute_eco_score(scores, resolve_weights(None))
    record_id = db.upsert_assessment(
        institution=raw.institution, period=raw.period, raw=raw.model_dump(),
        metrics=metrics, scores=scores, eco_score=old_score, category="Good",
    )
    result = client.get(f"/api/assessments/{record_id}").json()
    assert result["eco_score"] == old_score
    assert result["scoring_method"] == "weighted-indicators"
    assert all(i["contribution"] is not None for i in result["indicators"])


def test_raw_assessment_rejects_custom_weights(client):
    response = client.post("/api/assess", json=raw_payload(weights={"water": 1}))
    assert response.status_code == 422


def test_raw_assessment_rejects_nonfinite_values():
    with pytest.raises(ValueError):
        RawAssessment(**raw_payload(water_kl=float("inf")))


@pytest.mark.parametrize("value", [float("nan"), float("inf"), -1])
def test_prediction_rejects_invalid_inputs(value):
    with pytest.raises(ValueError):
        predict_eco_score({**notebook_campus(), "students": value})
