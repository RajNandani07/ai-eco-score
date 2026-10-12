# AI-Based Eco Score Calculator for Educational Institutions

Turns an institution's monthly electricity, water, waste, recycling, paper, green-cover and
carbon data into one standardised **0-100 Eco Score**, explains what is dragging it down, flags
unusual months with machine learning, and tracks progress over time.

> **ESC Project (BESK508)** · Dept. of Artificial Intelligence and Machine Learning ·
> BMS Institute of Technology and Management, Bengaluru · AY 2026-27 · Section AIML-D
> Team: Aditya Banerjee, Ayush Saklani, Madhuri Jena, Raj Nandani · Guide: Dr. KANTHARAJU V

**Scoring and database guide:** [docs/scoring-and-database.md](docs/scoring-and-database.md) explains
the indicator calculations, benchmarks, weights, persistence behavior, CSV import, and history trend.

## Features

- **Raw-data assessment** — enter monthly totals; the system converts them to per-person
  metrics, normalises each to 0-100 and computes `Eco Score = Σ (Wi × Si)`.
- **Performance categories** — Excellent, Good, Moderate, Needs Improvement.
- **Validation** — rejects impossible inputs (e.g. recycled > total waste, renewable > total
  electricity, bad month format) with readable messages.
- **AI / ML analysis** — detrended robust z-score anomalies per indicator and an Isolation Forest
  across all indicators, both against the institution's own history.
- **Trend & projection** — saved months feed a trend line and a 3-month projection.
- **CSV import** — upload monthly raw-data rows; validated Eco Scores are saved to the configured
  database and appear in the History trend.
- **Ranked recommendations** — actions sorted by how many Eco Score points they could win.
- **Dashboard** — gauge, indicator chart and table, insights, history view; light/dark theme.
- **Quick mode** — enter already-normalised 0-100 scores with sliders.

## Quick start

You need Python 3.10+ and Node.js 18+.

**1. Backend**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

API docs: http://127.0.0.1:8000/docs

**2. Frontend** (second terminal)

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173, choose **Start assessment**, and sign in with the demo account shown on the sign-in page. The default local credentials are `demo@ecoscore.local` / `demo123`.

**3. Optional: demo history** (from `backend/`, with the virtualenv active)

```bash
python -m scripts.seed_demo
```

Loads 12 months of synthetic data for "Demo Engineering College", including one deliberately
injected electricity spike so you can see anomaly detection fire. Then open **Progress**.

## Upload monthly data

Open **CSV import** or download the included template. Include
one row per institution and month, with these required columns:

```text
institution,period,occupants,electricity_kwh,renewable_kwh,water_kl,waste_kg,recycled_kg,paper_reams,green_cover_pct
```

`period` must use `YYYY-MM`; `carbon_tco2e` is optional. CSV uploads are limited to 5 MB and 1,000
rows. Each row is validated and scored before saving. The History graph uses saved assessments in
the configured database (PostgreSQL when `ECO_DB_URL` is set).

## Try the API

Sign in through the browser first, or use the `/api/auth/demo-login` endpoint to obtain a session cookie for API requests. Data endpoints require that cookie. For example, after saving it to `cookies.txt` with `curl -c cookies.txt`, send an assessment with:

```bash
curl -b cookies.txt -X POST http://127.0.0.1:8000/api/assess \
  -H "Content-Type: application/json" \
  -d '{"institution":"Main Campus","period":"2026-10","occupants":4200,
       "electricity_kwh":84000,"renewable_kwh":16800,"water_kl":9500,
       "waste_kg":13800,"recycled_kg":5500,"paper_reams":620,
       "green_cover_pct":17,"save":false}'
```

Returns the Eco Score, category, per-indicator breakdown, recommendations and anomaly flags.
Full endpoint list: [docs/architecture.md](docs/architecture.md).

## Tests

```bash
cd backend && python -m pytest -q      # 47 tests: scoring, ML, API, validation
cd frontend && npm run build           # production build check
```

GitHub Actions runs both on every push.

## Project layout

```
backend/    FastAPI app (scoring, anomaly detection, forecast, SQLite) + tests + demo seeder
frontend/   React + Vite dashboard (Recharts)
docs/       architecture.md, methodology.md
```

## Important: scoring assumptions

The benchmarks, indicator weights, category cut-offs and emission factors are **prototype
assumptions**, not an official environmental certification standard. The carbon estimate covers
electricity and landfilled waste only. Before presenting results as institutional findings,
validate these values with your guide or a sustainability expert. Details and rationale are in
[docs/methodology.md](docs/methodology.md); everything is editable in `backend/app/config.py`.

## Configuration

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `ECO_DB_URL` | *(empty, uses SQLite)* | PostgreSQL connection string, e.g. `postgresql://user:pass@localhost:5432/eco_score` |
| `ECO_DB_PATH` | `backend/data/eco.db` | SQLite file location when `ECO_DB_URL` is not set |
| `ECO_CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Allowed frontend origins |
| `ECO_DEMO_USER` | `demo@ecoscore.local` | Demo sign-in username |
| `ECO_DEMO_PASSWORD` | `demo123` | Demo password; change before exposing the app |
| `ECO_SESSION_SECRET` | Random per process | Signing key; set a long random value for sessions to survive restarts |
| `ECO_GRID_EMISSION_FACTOR` | `0.71` | kg CO2e per kWh, used for carbon estimates |
| `ECO_LANDFILL_EMISSION_FACTOR` | `0.5` | kg CO2e per kg landfilled waste |
| `VITE_API_URL` | *(empty, uses dev proxy)* | Backend URL for a production frontend build |
