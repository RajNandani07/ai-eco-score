# Eco Score Calculation and Database Storage

This guide describes how the application turns an assessment into an Eco Score and how it
persists assessments for history and trend analysis. It reflects the implementation in
`backend/app/config.py`, `backend/app/scoring.py`, `backend/app/service.py`, and `backend/app/db.py`.

> **Important:** The benchmarks, weights, and emission factors are prototype assumptions for
> demonstration. They are not an official sustainability certification standard. Review them
> with a sustainability expert before using scores for institutional decisions.

## 1. Assessment inputs

An assessment represents one institution (or department) for one calendar month. Raw-data
assessments use these fields:

| Field | Meaning | Validation |
|---|---|---|
| `institution` | Institution or department name | Required, trimmed, 1–120 characters |
| `period` | Month in `YYYY-MM` form | Required; month must be 01–12 |
| `occupants` | Students and staff represented by the assessment | Positive integer |
| `electricity_kwh` | Total electricity consumed during the month | Greater than zero |
| `renewable_kwh` | Portion of total electricity supplied by renewables | Non-negative and no greater than total electricity |
| `water_kl` | Total water consumed in kilolitres | Non-negative |
| `waste_kg` | Total waste generated | Greater than zero |
| `recycled_kg` | Waste recycled or composted | Non-negative and no greater than total waste |
| `paper_reams` | Paper consumed in 500-sheet reams | Non-negative |
| `green_cover_pct` | Green-cover share of campus area | 0–100 |
| `carbon_tco2e` | Measured carbon emissions in tonnes CO₂e | Optional, non-negative |

The API validates these constraints before calculating or saving. CSV import applies the same
assessment validation to each row.

## 2. Derived per-person indicators

The raw totals are converted to comparable metrics before scoring. Let:

- `P` = occupants
- `D` = number of calendar days in the submitted month
- `E` = total electricity in kWh
- `R` = renewable electricity in kWh
- `W` = waste generated in kg
- `C` = recycled or composted waste in kg

The metrics are:

| Indicator | Derived metric | Metric unit |
|---|---|---|
| Electricity use | `E / P` | kWh / person / month |
| Renewable energy | `100 × R / E` | percent of electricity |
| Water use | `1000 × water_kl / P / D` | litres / person / day |
| Waste generation | `1000 × W / P / D` | grams / person / day |
| Recycling rate | `100 × C / W` | percent of waste |
| Paper use | `500 × paper_reams / P` | sheets / person / month |
| Green cover | `green_cover_pct` | percent of campus area |
| Carbon footprint | see below | kg CO₂e / person / month |

The application uses the actual number of days in the submitted month for daily water and waste
figures, including leap years.

### Carbon metric

If `carbon_tco2e` is supplied, it is converted to kilograms and divided by occupants:

```text
carbon_kg_per_person = carbon_tco2e × 1000 / P
```

If no measured value is supplied, carbon is estimated from grid electricity and landfilled waste:

```text
grid_kwh = max(0, E - R)
landfilled_kg = max(0, W - C)
estimated_carbon_kg = grid_kwh × grid_emission_factor
                      + landfilled_kg × landfill_emission_factor
carbon_kg_per_person = estimated_carbon_kg / P
```

The default factors are `0.71 kg CO₂e/kWh` for grid electricity and `0.5 kg CO₂e/kg` for
landfilled waste. They can be configured using `ECO_GRID_EMISSION_FACTOR` and
`ECO_LANDFILL_EMISSION_FACTOR`. The estimate covers only these sources; it is not a complete
greenhouse-gas inventory.

## 3. Model prediction and indicator scores

For raw assessments (including CSV imports), the total Eco Score is predicted by the native
XGBoost model in `backend/models/xgb_ecoscore_regressor.json`. Training reproduces the supplied
[Colab notebook](https://colab.research.google.com/drive/1ldkvmBZKHwb07KueubyFpdzjsU2cXo0_)
using the bundled synthetic dataset and its stratified 80/20 split. Run
`python -m scripts.train_model` from `backend/` to retrain, then restart the backend.

The nine features are occupant count (mapped to students), annual electricity per occupant,
renewable share, daily water per occupant, annual waste per occupant, recycling rate,
annual paper per occupant, green cover, and annual carbon per occupant. Monthly per-occupant
totals are annualised by multiplying by 12; daily water uses actual calendar days. This assumes
a representative month. No score columns are passed into the model. Predictions are clamped
to 0–100 and rounded to one decimal place; categories follow the rounded score.

Indicator scores below still guide recommendations, independently of the total model prediction.
Their API `contribution` values are null for model assessments, since they are not model
attributions. Recommendation priority is a benchmark proxy, not a predicted model-score gain.

Each metric is scaled to a 0–100 indicator score using a linear mapping:

```text
indicator_score = clamp((metric - worst) / (best - worst) × 100, 0, 100)
```

Here, `clamp(x, 0, 100)` limits the value to the 0–100 range. For a lower-is-better indicator,
`best` is the lower metric value and `worst` is the higher value; the same equation therefore
rewards lower resource use. Values better than the best benchmark are capped at 100, and values
worse than the worst benchmark are floored at zero.

| Indicator | Direction | Best metric (100 points) | Worst metric (0 points) | Default weight |
|---|---|---:|---:|---:|
| Electricity use | Lower is better | 8 kWh/person/month | 60 kWh/person/month | 15% |
| Renewable energy | Higher is better | 75% | 0% | 15% |
| Water use | Lower is better | 25 litres/person/day | 135 litres/person/day | 15% |
| Waste generation | Lower is better | 25 g/person/day | 250 g/person/day | 10% |
| Recycling rate | Higher is better | 80% | 0% | 15% |
| Paper use | Lower is better | 20 sheets/person/month | 300 sheets/person/month | 5% |
| Green cover | Higher is better | 33% | 0% | 10% |
| Carbon footprint | Lower is better | 5 kg CO₂e/person/month | 40 kg CO₂e/person/month | 15% |

For quick-score mode only, the weighted result is:

```text
Eco Score = round(Σ(weight_i × indicator_score_i), 1)
```

The configured default weights add to 100%. If custom weights are provided for a quick
assessment, supplied indicator weights replace the corresponding defaults; omitted indicators
keep their defaults. The full set is then divided by its sum so the effective weights add to 1.
Negative weights and unknown indicator names are rejected.
Raw assessments reject custom weights because these do not control the trained model.

The displayed category is assigned from the rounded Eco Score:

| Eco Score | Category |
|---:|---|
| 80–100 | Excellent |
| 60–79.9 | Good |
| 40–59.9 | Moderate |
| 0–39.9 | Needs Improvement |

### Quick-score mode

Quick-score mode accepts all eight indicator scores directly on the 0–100 scale and combines
them with the same weighting and category rules. It has no raw input totals to derive and is not
saved to assessment history by the current application.

## 4. What is saved

When a raw assessment has `save: true` (the default), the service computes derived metrics,
indicator scores, model-predicted Eco Score, and category, then saves a record containing:

- institution and month;
- the original raw input values and `scoring_method` model version (JSON);
- derived per-person metrics (JSON);
- the eight normalized indicator scores (JSON);
- total Eco Score and category;
- a UTC creation timestamp.

The total Eco Score is stored as a numeric value rounded to one decimal place. Indicator scores
and the values needed for analysis are retained in the `scores` and `metrics` JSON fields.
Legacy records without a stored method are returned as `weighted-indicators`; stored totals
are not recomputed on read. Reassessing a month replaces it with a model-scored result.

The database enforces one record per institution and month with a unique constraint on
`(institution, period)`. Saving a second assessment for that same pair is an **upsert**: it
replaces the raw data, metrics, scores, total, category, and creation timestamp on the existing
record rather than creating a second history row. The record ID is returned.

If `save: false`, the API returns the calculated score but does not store it. Anomaly checks can
still compare the assessment to saved history.

## 5. PostgreSQL and SQLite

Set `ECO_DB_URL` to a PostgreSQL connection URL to select PostgreSQL, for example:

```text
postgresql://<user>:<password>@localhost:5432/eco_score
```

The application connects to that database and creates the `assessments` table during startup if
it does not exist. The PostgreSQL table uses:

- `BIGSERIAL` for the ID;
- `JSONB` for raw input, metrics, and indicator scores;
- `DOUBLE PRECISION` for Eco Score;
- `TEXT` for institution, period, category, and timestamp;
- a unique constraint for institution/month.

Do not put a real database password in source code or commit it to Git. Use an environment
variable or a local ignored `.env` file and do not share the value.

When `ECO_DB_URL` is unset or is not a supported PostgreSQL URL, the app uses SQLite at
`ECO_DB_PATH`; by default this is `backend/data/eco.db`. The SQLite schema stores JSON objects as
text and uses an auto-incrementing integer ID. Its logical assessment fields and unique institution
/ month behavior match the PostgreSQL implementation.

## 6. CSV imports

CSV upload accepts up to 1,000 data rows and 5 MB. The required column names are:

```text
institution,period,occupants,electricity_kwh,renewable_kwh,water_kl,waste_kg,recycled_kg,paper_reams,green_cover_pct
```

`carbon_tco2e` is optional. Each non-empty row is validated as a normal raw assessment, scored by
the same service, and saved using the same upsert rule. The file's rows are validated before
scoring begins. A malformed file is rejected with a row or column error; duplicate
institution/month pairs within one CSV are rejected. If a CSV contains a pair already in the
database, that saved month is updated.

After import, the History page loads the saved records from the selected database. It does not
draw the trend directly from the CSV file.

## 7. History, trend, and forecast

History queries saved assessment rows for the selected institution, ordered by `period`. The
graph's actual line uses the stored `eco_score` for each month. The database stores assessments,
not graph pixels or forecast points; the forecast is recalculated when history is requested.

With at least three saved months, the backend fits a straight line to the ordered Eco Scores using
least squares. It labels the trend:

- **Improving** when slope is greater than `+0.5` score points per observation/month;
- **Declining** when slope is less than `-0.5`;
- **Stable** otherwise.

The app projects the next three calendar months by extending that line and clamps projected scores
to 0–100. This is a simple linear projection, not a seasonal or causal prediction. Missing months
are not synthesized; the fitted x-values are consecutive positions in the available ordered
records.

## 8. API and implementation map

| Concern | Location |
|---|---|
| Indicator benchmarks, weights, categories, configurable factors, database settings | `backend/app/config.py` |
| Metric derivation, normalization, weight resolution, total score, category | `backend/app/scoring.py` |
| Validation models for raw and quick inputs | `backend/app/schemas.py` |
| Assessment orchestration and history response | `backend/app/service.py` |
| Table schemas, connections, upsert, history reads, deletion | `backend/app/db.py` |
| API routes, startup initialization, CSV validation/import | `backend/app/main.py` |
| Trend projection | `backend/app/forecast.py` |
| Demo synthetic data generator | `backend/scripts/seed_demo.py` |

Relevant endpoints:

- `POST /api/assess` — calculate a raw assessment and save by default;
- `POST /api/score` — calculate from pre-normalized indicator scores without saving;
- `POST /api/assessments/upload` — validate and save CSV monthly assessments;
- `GET /api/institutions` — list institutions with stored records;
- `GET /api/history?institution=...` — retrieve saved rows and a calculated forecast;
- `DELETE /api/history/{assessment_id}` — delete one saved record.
