"""Orchestrates one assessment: metrics -> scores -> Eco Score -> AI analysis -> storage."""

from __future__ import annotations

from . import db
from .anomaly import detect_anomalies, multivariate_anomaly
from .config import INDICATOR_KEYS, INDICATOR_MAP
from .forecast import forecast_scores
from .ml_scoring import MODEL_VERSION, campus_features, predict_eco_score
from .recommendations import build_recommendations, build_strengths
from .schemas import QuickScoreRequest, RawAssessment
from .scoring import (
    categorize,
    compute_eco_score,
    derive_metrics,
    resolve_weights,
    score_metrics,
)


def _indicator_rows(
    scores: dict[str, float], weights: dict[str, float], metrics: dict[str, float] | None,
    *, model_scored: bool = False,
) -> list[dict]:
    rows = []
    for key in INDICATOR_KEYS:
        ind = INDICATOR_MAP[key]
        rows.append(
            {
                "key": key,
                "label": ind.label,
                "unit": ind.unit,
                "higher_is_better": ind.higher_is_better,
                "value": round(metrics[key], 2) if metrics else None,
                "score": round(scores[key], 1),
                "weight": round(weights[key], 4),
                "contribution": None if model_scored else round(weights[key] * scores[key], 2),
            }
        )
    return rows


def assess_raw(raw: RawAssessment) -> dict:
    """Full assessment from raw monthly totals."""
    metrics, carbon_estimated = derive_metrics(raw)
    scores = score_metrics(metrics)
    weights = resolve_weights(raw.weights)
    eco_score = predict_eco_score(campus_features(raw, metrics))
    category = categorize(eco_score)

    baseline = db.history_metrics(raw.institution, exclude_period=raw.period)
    result = {
        "institution": raw.institution,
        "period": raw.period,
        "eco_score": eco_score,
        "scoring_method": MODEL_VERSION,
        "category": category,
        "indicators": _indicator_rows(scores, weights, metrics, model_scored=True),
        "recommendations": build_recommendations(scores, weights),
        "strengths": build_strengths(scores),
        "anomalies": detect_anomalies(baseline, metrics),
        "multivariate_anomaly": multivariate_anomaly(baseline, metrics),
        "carbon_estimated": carbon_estimated,
        "saved": False,
        "id": None,
    }
    if raw.save:
        result["id"] = db.upsert_assessment(
            institution=raw.institution,
            period=raw.period,
            raw={**raw.model_dump(exclude={"save"}), "scoring_method": MODEL_VERSION},
            metrics=metrics,
            scores=scores,
            eco_score=eco_score,
            category=category,
        )
        result["saved"] = True
    return result


def assess_quick(req: QuickScoreRequest) -> dict:
    """Eco Score from scores that are already normalised to 0-100."""
    scores = {key: getattr(req, f"{key}_score") for key in INDICATOR_KEYS}
    weights = resolve_weights(req.weights)
    eco_score = compute_eco_score(scores, weights)
    return {
        "eco_score": eco_score,
        "category": categorize(eco_score),
        "indicators": _indicator_rows(scores, weights, None),
        "recommendations": build_recommendations(scores, weights),
        "strengths": build_strengths(scores),
        "anomalies": [],
        "multivariate_anomaly": None,
        "carbon_estimated": None,
        "saved": False,
    }


def history_with_forecast(institution: str) -> dict:
    records = db.list_records(institution)
    points = [(r["period"], r["eco_score"]) for r in records]
    return {
        "institution": institution,
        "records": records,
        "forecast": forecast_scores(points),
    }


def get_assessment_result(assessment_id: int) -> dict | None:
    record = db.get_assessment(assessment_id)
    if record is None:
        return None
    scores = record["scores"]
    scoring_method = record["raw"].get("scoring_method", "weighted-indicators")
    weights = resolve_weights(record["raw"].get("weights"))
    baseline = db.history_metrics(record["institution"], exclude_period=record["period"])
    return {
        "id": record["id"],
        "institution": record["institution"],
        "period": record["period"],
        "eco_score": record["eco_score"],
        "scoring_method": scoring_method,
        "category": record["category"],
        "indicators": _indicator_rows(scores, weights, record["metrics"], model_scored=scoring_method != "weighted-indicators"),
        "recommendations": build_recommendations(scores, weights),
        "strengths": build_strengths(scores),
        "anomalies": detect_anomalies(baseline, record["metrics"]),
        "multivariate_anomaly": multivariate_anomaly(baseline, record["metrics"]),
        "carbon_estimated": record["raw"].get("carbon_tco2e") is None,
        "saved": True,
    }
