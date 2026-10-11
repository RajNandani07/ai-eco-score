"""FastAPI application for the AI-Based Eco Score Calculator."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from . import config, db, service
from .schemas import (
    HistoryResponse,
    QuickScoreRequest,
    RawAssessment,
    ScoreResponse,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init_db()
    yield


app = FastAPI(
    title="AI-Based Eco Score Calculator",
    version="1.0.0",
    description="Converts environmental indicators of an educational institution "
    "into a standardised 0-100 Eco Score with analysis and recommendations.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/api/config")
def get_config() -> dict:
    """Indicators, benchmarks, weights and category cut-offs used for scoring."""
    return {
        "indicators": [
            {
                "key": i.key,
                "label": i.label,
                "unit": i.unit,
                "higher_is_better": i.higher_is_better,
                "best": i.best,
                "worst": i.worst,
                "weight": i.weight,
            }
            for i in config.INDICATORS
        ],
        "categories": [{"min_score": m, "label": l} for m, l in config.CATEGORIES],
        "note": "Benchmarks and weights are prototype assumptions, not an "
        "official certification standard.",
    }


@app.post("/api/assess", response_model=ScoreResponse)
def assess(payload: RawAssessment) -> dict:
    """Full assessment from raw monthly totals (normalise, score, analyse, store)."""
    return service.assess_raw(payload)


@app.post("/api/score", response_model=ScoreResponse)
def score(payload: QuickScoreRequest) -> dict:
    """Quick mode: Eco Score from indicator scores already on a 0-100 scale."""
    return service.assess_quick(payload)


@app.get("/api/institutions", response_model=list[str])
def institutions() -> list[str]:
    return db.list_institutions()


@app.get("/api/history", response_model=HistoryResponse)
def history(institution: str = Query(min_length=1)) -> dict:
    """Stored assessments for an institution plus a simple trend forecast."""
    return service.history_with_forecast(institution)


@app.delete("/api/history/{assessment_id}", status_code=204)
def delete_history(assessment_id: int) -> None:
    if not db.delete_assessment(assessment_id):
        raise HTTPException(status_code=404, detail="Assessment not found")
