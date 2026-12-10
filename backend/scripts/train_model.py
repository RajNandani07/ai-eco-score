"""Reproduce the notebook's XGBoost regression training, without score leakage.

Run from backend/: python -m scripts.train_model
"""

import csv
import hashlib
import json
from pathlib import Path

import numpy as np
import xgboost
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
from xgboost import XGBRegressor

from app.ml_scoring import FEATURES, MODEL_PATH, MODEL_VERSION

DATASET = Path(__file__).resolve().parents[1] / "datasets" / "synthetic_college_ecoscore_dataset.csv"
NOTEBOOK = "https://colab.research.google.com/drive/1ldkvmBZKHwb07KueubyFpdzjsU2cXo0_"


def main():
    with DATASET.open(newline="", encoding="utf-8-sig") as source:
        rows = list(csv.DictReader(source))
    features = np.array([[float(row[key]) for key in FEATURES] for row in rows])
    target = np.array([float(row["eco_score"]) for row in rows])
    class_order = ["Needs Improvement", "Moderate", "Good", "Excellent"]
    levels = [class_order.index(row["level"]) for row in rows]
    if not np.isfinite(features).all() or not np.isfinite(target).all():
        raise ValueError("Dataset contains non-finite values")
    x_train, x_test, y_train, y_test = train_test_split(
        features, target, test_size=0.20, random_state=42, stratify=levels,
    )
    model = XGBRegressor(
        n_estimators=250, learning_rate=0.05, max_depth=3, min_child_weight=4,
        subsample=0.8, colsample_bytree=0.8, reg_alpha=0.5, reg_lambda=2.0,
        random_state=42, n_jobs=-1,
    )
    model.fit(x_train, y_train)
    predicted = model.predict(x_test)
    metadata = {
        "model_version": MODEL_VERSION, "notebook": NOTEBOOK,
        "dataset": DATASET.name,
        "dataset_sha256": hashlib.sha256(DATASET.read_bytes()).hexdigest(),
        "xgboost_version": xgboost.__version__, "features": FEATURES,
        "training_rows": len(x_train), "test_rows": len(x_test),
        "test_r2": float(r2_score(y_test, predicted)),
        "test_mae": float(mean_absolute_error(y_test, predicted)),
        "monthly_conversion": "Monthly per-occupant totals multiplied by 12; water uses actual days in month. Occupants represent the students feature.",
    }
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    model.save_model(MODEL_PATH)
    MODEL_PATH.with_name("model_metadata.json").write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    reloaded = XGBRegressor()
    reloaded.load_model(MODEL_PATH)
    np.testing.assert_allclose(reloaded.predict(x_test), predicted)
    print(json.dumps(metadata, indent=2))


if __name__ == "__main__":
    main()
