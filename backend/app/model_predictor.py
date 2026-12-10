"""Runtime loader for the synthetic-data Eco Score prediction model."""

from __future__ import annotations

from pathlib import Path
from functools import lru_cache

import joblib
import numpy as np

from .schemas import RawAssessment

MODEL_PATH = Path(__file__).resolve().parents[1] / "model" / "eco_score_model.joblib"
MODEL_VERSION = "synthetic-random-forest-v1"


def _features(raw: RawAssessment) -> list[float]:
    return [
        raw.occupants, raw.electricity_kwh, raw.renewable_kwh, raw.water_kl,
        raw.waste_kg, raw.recycled_kg, raw.paper_reams, raw.green_cover_pct,
        raw.carbon_tco2e if raw.carbon_tco2e is not None else -1.0,
    ]


@lru_cache(maxsize=1)
def _load_model():
    return joblib.load(MODEL_PATH) if MODEL_PATH.exists() else None


def predict(raw: RawAssessment, fallback_score: float) -> dict[str, float | str]:
    """Predict a score and uncertainty from the trained forest ensemble."""
    model = _load_model()
    if model is None:
        return {"predicted_eco_score": fallback_score, "prediction_confidence": 0.0, "model_version": "benchmark-fallback"}
    tree_predictions = np.asarray([tree.predict([_features(raw)])[0] for tree in model.estimators_])
    prediction = float(np.clip(tree_predictions.mean(), 0, 100))
    confidence = round(max(0.0, min(0.99, 1.0 - float(tree_predictions.std()) / 20.0)), 2)
    return {"predicted_eco_score": round(prediction, 1), "prediction_confidence": confidence, "model_version": MODEL_VERSION}
