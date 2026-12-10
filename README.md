# Eco Score for Educational Institutions

Eco Score turns a campus's monthly energy, water, waste, recycling, paper, green-cover, and carbon data into a **0–100 score**. It shows the indicator breakdown, recommends actions, flags unusual months, and tracks saved assessments over time.


Raw assessments and CSV imports predict Eco Score with **XGBoost trained on the supplied 600-college synthetic dataset**, following the [Colab notebook](https://colab.research.google.com/drive/1ldkvmBZKHwb07KueubyFpdzjsU2cXo0_). The model uses nine raw features, excluding all intermediate score columns. Indicator breakdowns still use prototype benchmarks for recommendations; they do not sum to the predicted score. Quick mode remains a weighted indicator calculation. See [scoring and database details](docs/scoring-and-database.md) and the [methodology](docs/methodology.md).

The dataset is in `backend/datasets/`, and the trained native JSON model and validation metrics are in `backend/models/`. The backend loads the model once at startup, with no training or Colab connection needed for requests. To retrain after updating the dataset, run `python -m scripts.train_model` from `backend/`, then restart the backend. The notebook's stratified 80/20 split and XGBoost settings are reproduced; the held-out MAE is about **0.85 score points**, with **R² 0.993** on synthetic data.

Monthly electricity, waste, paper, and carbon per occupant are multiplied by 12 to match annual training features; daily water uses the actual days in the month. Occupant count represents the notebook's student-count feature. This assumes the submitted month represents the year. The model has not been validated on real campuses. Existing saved scores retain their original method until reassessed.

## What is available

- Public home page with feature overview and an explicitly labelled sample score preview.
- Demo sign-in with a backend-validated, eight-hour, HttpOnly cookie session.
- Four-step raw-data assessment and a quick mode for already-normalised indicator scores.
- Saved results at `/results/:id`, with score, indicator chart, recommendations, and anomaly insights.
- CSV import on its own page and a progress view with trends and a three-month projection.
- SQLite by default, with PostgreSQL support through `ECO_DB_URL`.
- Model-based Eco Score trained on the supplied 600-college dataset, with benchmark indicators for recommendations.

**Green cover is currently entered as a percentage.** Satellite image upload, vegetation detection, and map overlays are planned work; the app does not measure green cover from imagery yet.

## Run locally

You need Python 3.10+ and a Node.js version supported by the installed Vite release.

Start the backend from the repository root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m scripts.train_model
uvicorn app.main:app --reload
```

On macOS or Linux, activate with `source .venv/bin/activate`. The API runs at <http://127.0.0.1:8000>; interactive API docs are at <http://127.0.0.1:8000/docs>.

In a second terminal, start the frontend:

```powershell
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>, choose **Start assessment**, and sign in with the local demo account:

```text
Email:    demo@ecoscore.local
Password: demo123
```

The Vite development server proxies `/api` to the backend on port 8000. To change ports or deploy the frontend separately, update [vite.config.js](frontend/vite.config.js) or set `VITE_API_URL` to the backend origin at build time.

### Optional sample history

From `backend/`, with the Python environment active:

```powershell
python -m scripts.seed_demo
```

This adds 12 synthetic months for “Demo Engineering College”, including an electricity spike. Open **Progress** after signing in to inspect the trend.

## Using the app

| Page | Path | Purpose |
| --- | --- | --- |
| Home | `/` | Product overview and entry point |
| Sign in | `/sign-in` | Demo credentials and session creation |
| Assessment | `/assessment` | Guided monthly assessment or quick scoring |
| Saved result | `/results/:id` | Reloadable result for a saved assessment |
| CSV import | `/upload/csv` | Import monthly assessments |
| Progress | `/dashboard` | Saved history, chart, and projection |

Raw assessments use an institution name, month (`YYYY-MM`), occupant count, electricity and renewable electricity, water, waste and recycling, paper, and green-cover percentage. Measured carbon emissions are optional; when omitted, the backend estimates them from electricity and landfilled waste. Backend validation rejects values such as renewable electricity above total electricity or recycling above total waste.

Saved assessments can be revisited by ID. Quick-score results and raw assessments submitted with **Save this assessment to history** unchecked are previews: they have no saved ID and will disappear on refresh. Submitting the same institution and month again **replaces that month's saved record**.

### CSV import

The CSV page provides a downloadable template. Required headers are:

```text
institution,period,occupants,electricity_kwh,renewable_kwh,water_kl,waste_kg,recycled_kg,paper_reams,green_cover_pct
```

`carbon_tco2e` is optional. Files must be UTF-8 CSV, at most **5 MB** and **1,000 data rows**. The server validates every row before saving any of them. The current workflow reports errors and a saved-row count; it does not yet offer a row preview or downloadable error report.

## API

`/api/health` and `/api/config` are public. Assessment, CSV, history, and result endpoints require a demo session cookie. For example, in a shell with `curl`:

```bash
curl -c cookies.txt -X POST http://127.0.0.1:8000/api/auth/demo-login \
  -H 'Content-Type: application/json' \
  -d '{"username":"demo@ecoscore.local","password":"demo123"}'

curl -b cookies.txt -X POST http://127.0.0.1:8000/api/assess \
  -H 'Content-Type: application/json' \
  -d '{"institution":"Main Campus","period":"2026-10","occupants":4200,"electricity_kwh":84000,"renewable_kwh":16800,"water_kl":9500,"waste_kg":13800,"recycled_kg":5500,"paper_reams":620,"green_cover_pct":17}'
```

The response includes an `id` when saved. Fetch it with `GET /api/assessments/{id}` using the same cookie. Other endpoints include `POST /api/score`, `POST /api/assessments/upload`, `GET /api/history?institution=...`, `GET /api/institutions`, and `DELETE /api/history/{id}`. See the generated API docs for request and response schemas.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `ECO_DB_URL` | Empty | PostgreSQL connection URL; uses SQLite when unset |
| `ECO_DB_PATH` | `backend/data/eco.db` | SQLite file location |
| `ECO_CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Allowed browser origins |
| `ECO_DEMO_USER` | `demo@ecoscore.local` | Demo username |
| `ECO_DEMO_PASSWORD` | `demo123` | Demo password |
| `ECO_SESSION_SECRET` | Random per process | Cookie signing key; set a long random value to keep sessions valid across restarts |
| `ECO_GRID_EMISSION_FACTOR` | `0.71` | kg CO₂e per kWh for estimates |
| `ECO_LANDFILL_EMISSION_FACTOR` | `0.5` | kg CO₂e per kg landfilled waste for estimates |
| `VITE_API_URL` | Empty | API origin in frontend builds; empty uses the same origin |

The sign-in page displays the **default** demo credentials. If you change the demo username or password on the backend, update the sign-in guidance in [SiteApp.jsx](frontend/src/SiteApp.jsx) too. For any externally accessible demo, change the default password and set `ECO_SESSION_SECRET`. All demo users share the same account and can access the same saved data; this is not multi-user access control. Serve frontend and API from the same site for the current cookie settings, and use HTTPS in deployment.

## Tests and build

```powershell
cd backend
python -m pytest -q

cd ../frontend
npm run build
```

The backend suite covers scoring, input validation, CSV import, history, demo sessions, and result retrieval. The frontend command checks the production build. GitHub Actions runs both checks on push.

## Project layout

```text
backend/app/       FastAPI routes, authentication, scoring, analysis, persistence, model inference
backend/datasets/  Supplied college training dataset
backend/models/    Active XGBoost artifact and validation metadata
backend/dataset/   Earlier synthetic dataset (legacy)
backend/model/     Earlier Random Forest artifact (legacy, unused by assessments)
backend/tests/     API and scoring tests
backend/scripts/   Demo data seeder and model training pipeline
frontend/src/      React pages, components, API client, and styles
docs/              Architecture, methodology, and scoring notes
```

The carbon estimate includes electricity and landfilled waste only. Validate the benchmark values and emission factors with a sustainability expert before presenting scores as institutional findings.
