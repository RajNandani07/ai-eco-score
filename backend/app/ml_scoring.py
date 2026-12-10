"""Inference using the XGBoost regressor from the supplied Colab workflow."""

from functools import lru_cache
from pathlib import Path

import numpy as np
from xgboost import XGBRegressor

FEATURES = (
    "students", "energy_kwh_per_student_yr", "renewable_share_pct",
    "water_litres_per_student_day", "waste_kg_per_student_yr",
    "recycling_rate_pct", "paper_sheets_per_student_yr", "green_cover_pct",
    "carbon_kgco2e_per_student_yr",
)
MODEL_PATH = Path(__file__).resolve().parents[1] / "models" / "xgb_ecoscore_regressor.json"
MODEL_VERSION = "xgboost-v1-synthetic"


@lru_cache(maxsize=1)
def load_model() -> XGBRegressor:
    if not MODEL_PATH.is_file():
        raise RuntimeError("Eco Score model missing. Run python -m scripts.train_model from backend/.")
    model = XGBRegressor()
    model.load_model(MODEL_PATH)
    return model


def campus_features(raw, metrics: dict[str, float]) -> dict[str, float]:
    """Treat the submitted month as representative and annualise monthly totals."""
    return dict(zip(FEATURES, (
        raw.occupants,
        metrics["electricity"] * 12,
        metrics["renewable_energy"],
        metrics["water"],
        raw.waste_kg / raw.occupants * 12,
        metrics["recycling"],
        metrics["paper"] * 12,
        metrics["green_cover"],
        metrics["carbon"] * 12,
    )))


def predict_eco_score(features: dict[str, float]) -> float:
    values = np.array([[features[key] for key in FEATURES]], dtype=float)
    if not np.isfinite(values).all() or (values < 0).any():
        raise ValueError("Model inputs must be finite and non-negative")
    score = float(load_model().predict(values)[0])
    if not np.isfinite(score):
        raise ValueError("Eco Score model returned a non-finite prediction")
    return round(float(np.clip(score, 0, 100)), 1)
