"""Generate reproducible synthetic data and train the Eco Score model."""

from __future__ import annotations

import csv
import random
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split

from app.schemas import RawAssessment
from app.scoring import compute_eco_score, derive_metrics, resolve_weights, score_metrics

ROOT = Path(__file__).resolve().parents[1]
DATASET = ROOT / "dataset" / "synthetic_eco_scores.csv"
MODEL = ROOT / "model" / "eco_score_model.joblib"
FEATURES = ["occupants", "electricity_kwh", "renewable_kwh", "water_kl", "waste_kg", "recycled_kg", "paper_reams", "green_cover_pct", "carbon_tco2e"]


def make_row(rng: random.Random, index: int) -> dict:
    occupants = rng.randint(250, 5000)
    electricity = occupants * rng.uniform(8, 58)
    renewable = electricity * rng.uniform(0, 0.82)
    water = occupants * rng.uniform(0.025, 0.135) * rng.uniform(28, 31)
    waste = occupants * rng.uniform(0.025, 0.25) * rng.uniform(28, 31)
    recycled = waste * rng.uniform(0, 0.9)
    carbon = ((electricity - renewable) * 0.71 + (waste - recycled) * 0.5) / 1000 * rng.uniform(0.92, 1.08)
    row = {"institution": f"Synthetic Campus {index % 40:02d}", "period": "2026-01", "occupants": occupants,
           "electricity_kwh": round(electricity, 2), "renewable_kwh": round(renewable, 2), "water_kl": round(water, 2),
           "waste_kg": round(waste, 2), "recycled_kg": round(recycled, 2), "paper_reams": round(occupants * rng.uniform(0.02, 0.6), 2),
           "green_cover_pct": round(rng.uniform(0, 48), 2), "carbon_tco2e": round(carbon, 3)}
    assessment = RawAssessment(**row, save=False)
    metrics, _ = derive_metrics(assessment)
    row["eco_score"] = compute_eco_score(score_metrics(metrics), resolve_weights(None))
    return row


def main() -> None:
    rng = random.Random(20261207)
    DATASET.parent.mkdir(exist_ok=True)
    MODEL.parent.mkdir(exist_ok=True)
    rows = [make_row(rng, index) for index in range(2500)]
    with DATASET.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0]))
        writer.writeheader(); writer.writerows(rows)
    x = np.asarray([[row[name] for name in FEATURES] for row in rows], dtype=float)
    y = np.asarray([row["eco_score"] for row in rows], dtype=float)
    x_train, x_test, y_train, y_test = train_test_split(x, y, test_size=0.2, random_state=42)
    model = RandomForestRegressor(n_estimators=180, random_state=42, min_samples_leaf=2, n_jobs=-1)
    model.fit(x_train, y_train)
    predictions = model.predict(x_test)
    joblib.dump(model, MODEL)
    print(f"dataset={DATASET} rows={len(rows)}")
    print(f"model={MODEL} mae={mean_absolute_error(y_test, predictions):.2f} r2={r2_score(y_test, predictions):.3f}")


if __name__ == "__main__":
    main()
