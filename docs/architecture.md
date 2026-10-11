# Architecture

The system follows the pipeline described in the project synopsis:
data collection → preprocessing → normalisation → AI analysis → scoring → dashboard.

```mermaid
flowchart LR
    A[Data entry form<br/>monthly totals] --> B[Validation<br/>Pydantic schemas]
    B --> C[Preprocessing<br/>per-person metrics]
    C --> D[Normalisation<br/>0-100 per indicator]
    D --> E[Scoring engine<br/>Eco Score = sum Wi x Si]
    C --> F[AI / ML analysis<br/>anomalies + trend]
    H[(SQLite<br/>history)] --> F
    E --> G[Recommendations<br/>ranked by points gained]
    E --> H
    E --> I[React dashboard]
    F --> I
    G --> I
```

## Backend modules (`backend/app`)

| Module | Responsibility |
| --- | --- |
| `config.py` | Indicators, benchmarks, weights, category cut-offs, thresholds (single source of truth) |
| `schemas.py` | Request / response models and input validation |
| `scoring.py` | Per-person metrics, linear normalisation, weighted Eco Score, categories |
| `anomaly.py` | Detrended robust z-score per indicator + Isolation Forest across indicators |
| `forecast.py` | Linear-trend projection of the Eco Score |
| `recommendations.py` | Weak-indicator advice ranked by potential Eco Score gain |
| `db.py` | SQLite persistence (one row per institution and month) |
| `service.py` | Orchestrates one assessment end to end |
| `main.py` | FastAPI routes |

Each module has one job, so scoring, AI analysis and the dashboard can be changed independently
(a non-functional requirement in the synopsis). New indicators are added by appending to
`INDICATORS` in `config.py` and deriving its metric in `scoring.derive_metrics`.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Liveness check |
| GET | `/api/config` | Indicators, benchmarks, weights and categories in use |
| POST | `/api/assess` | Full assessment from raw monthly totals (optionally saved) |
| POST | `/api/score` | Quick mode: Eco Score from scores already on a 0-100 scale |
| GET | `/api/institutions` | Institutions with saved history |
| GET | `/api/history?institution=` | Saved months plus trend projection |
| DELETE | `/api/history/{id}` | Remove one saved month |

Interactive docs are served at `/docs` when the backend is running.
