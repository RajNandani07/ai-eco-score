# Scoring methodology

> **Read this first.** Every benchmark, weight and emission factor below is a *prototype
> assumption* chosen so that scores behave sensibly for a typical Indian college campus. They are
> **not** an official certification standard. Validate them with your guide or a sustainability
> expert before presenting results as institutional findings. All values live in
> `backend/app/config.py`.

## 1. Metrics (per person)

Raw monthly totals are divided by the number of occupants (students + staff) so institutions of
different sizes can be compared.

| Indicator | Metric | Direction |
| --- | --- | --- |
| Electricity | kWh per person per month | lower is better |
| Renewable energy | renewable kWh as % of total kWh | higher is better |
| Water | litres per person per day | lower is better |
| Waste | grams per person per day | lower is better |
| Recycling | recycled kg as % of total waste kg | higher is better |
| Paper | sheets per person per month (1 ream = 500 sheets) | lower is better |
| Green cover | % of campus area | higher is better |
| Carbon | kg CO2e per person per month | lower is better |

**Carbon.** If a measured value is supplied it is used. Otherwise it is estimated as
`(electricity - renewable) x 0.71 kg/kWh + (waste - recycled) x 0.5 kg/kg`. Both factors are
approximate and configurable through `ECO_GRID_EMISSION_FACTOR` and
`ECO_LANDFILL_EMISSION_FACTOR`. The estimate covers electricity and landfilled waste only —
it excludes transport, diesel generators, LPG and other sources, and the dashboard says so.

## 2. Normalisation

Each metric is mapped linearly to 0-100 between a *best* benchmark (score 100) and a *worst*
benchmark (score 0), then clamped:

```
Si = clamp( (value - worst) / (best - worst) x 100, 0, 100 )
```

The same formula handles both directions because `best < worst` for lower-is-better indicators.

| Indicator | Best (100) | Worst (0) | Weight |
| --- | --- | --- | --- |
| Electricity | 8 | 60 | 15% |
| Renewable energy | 75 | 0 | 15% |
| Water | 25 | 135 | 15% |
| Waste | 25 | 250 | 10% |
| Recycling | 80 | 0 | 15% |
| Paper | 20 | 300 | 5% |
| Green cover | 33 | 0 | 10% |
| Carbon | 5 | 40 | 15% |

The 33% green-cover benchmark echoes India's national forest-policy target; the others are
rounded engineering judgements.

## 3. Eco Score

Raw assessments and CSV imports use the XGBoost regressor in `backend/models/`, trained by
`python -m scripts.train_model` on `backend/datasets/synthetic_college_ecoscore_dataset.csv`.
The feature order, source notebook, dataset checksum, training library version, and held-out
metrics are recorded in `backend/models/model_metadata.json`. Training follows the notebook's
stratified 80/20 split (seed 42), with 480 training rows and 120 held-out rows. Only the nine raw
campus features are used; intermediate scores and the level label are excluded from model inputs.

Monthly electricity, waste, paper, and carbon per occupant are multiplied by 12. Water is
converted to litres per occupant per actual calendar day. Renewable share, recycling rate,
and green cover remain percentages. The occupant count represents the notebook's `students`
feature. Annualisation assumes this month is representative; students plus staff is an
approximation to the training dataset's student population.

The prediction is clamped to 0–100 and rounded to one decimal place. Categories below follow
that rounded prediction. Indicator benchmarks remain useful for recommendations but are not
model contributions. Raw assessments reject custom weights. Quick mode alone uses:

```
Eco Score = sum( Wi x Si )     (weights renormalised to sum to 1)
```

| Score | Category |
| --- | --- |
| 80 - 100 | Excellent |
| 60 - 79.9 | Good |
| 40 - 59.9 | Moderate |
| 0 - 39.9 | Needs Improvement |

Custom weights may be passed to the quick-score API; they are renormalised, so only their ratios matter.

## 4. AI / machine-learning analysis

These methods compare an institution **against its own history**. They flag unusual months —
they do not judge whether performance is good or bad (the score does that).

* **Per-indicator anomalies.** With 6+ saved months, a linear trend is removed from each
  indicator's history so steady improvement is not mistaken for an anomaly. The new month is then
  scored with a robust z-score (median / MAD). A month is flagged only if `|z| >= 3.5` **and** it
  is at least 15% away from the expected value, which avoids flagging tiny, practically
  meaningless deviations on short histories. With 4-5 months a plain robust z-score is used.
* **Overall pattern.** With 12+ saved months an Isolation Forest is fitted on all eight
  (standardised) indicators together to catch combinations that look unusual even when each one
  looks fine alone.
* **Trend projection.** With 3+ saved months a straight line is fitted to the Eco Score and
  projected three months ahead. It is a simple trend line, not a seasonal model; treat it as an
  indication of direction only.

## 5. Recommendations

Indicators scoring below 60 get an action. Each is tagged `high` (< 40) or `medium` (< 60) and
ranked by the benchmark priority proxy `Wi x (100 - Si)`. In quick mode this is the potential
weighted-score gain from lifting the indicator to 100. It is not an estimate of the XGBoost
score gain and is not displayed as predicted points for model assessments.
The advice text is rule-based, not generated.

## 6. Known limitations

* Benchmarks and weights are assumptions (see the note at the top).
* The model learns synthetic labels and has not been validated against real campus outcomes.
* Historical assessments keep their saved scores and method; reassess a month to use the model.
* Occupant count is a single headcount; part-time use, hostels and day-scholar patterns are not
  modelled.
* Anomaly detection and forecasting need several months of saved data to activate.
* Demo authentication uses one shared account rather than separate institution accounts.
* The synopsis mentions an optional sensor / IoT interface and department-level comparison.
  Departments or blocks can be assessed today by entering each as its own "institution" name, but
  there is no live sensor integration.
