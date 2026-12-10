"""FastAPI application for the AI-Based Eco Score Calculator."""

from __future__ import annotations

import csv
import io
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from pydantic import ValidationError

from . import auth, config, db, service
from .ml_scoring import MODEL_VERSION, load_model
from .schemas import (
    HistoryResponse,
    QuickScoreRequest,
    RawAssessment,
    ScoreResponse,
)

CSV_REQUIRED_FIELDS = {
    "institution",
    "period",
    "occupants",
    "electricity_kwh",
    "renewable_kwh",
    "water_kl",
    "waste_kg",
    "recycled_kg",
    "paper_reams",
    "green_cover_pct",
}
CSV_OPTIONAL_FIELDS = {"carbon_tco2e"}
MAX_CSV_BYTES = 5 * 1024 * 1024
MAX_CSV_ROWS = 1000


@asynccontextmanager
async def lifespan(_: FastAPI):
    load_model()
    db.init_db()
    yield


app = FastAPI(
    title="AI-Based Eco Score Calculator",
    version="1.0.0",
    description="Converts environmental indicators of an educational institution "
    "into a standardised 0-100 Eco Score with analysis and recommendations.",
    lifespan=lifespan,
)

class DemoLogin(BaseModel):
    username: str
    password: str


@app.middleware("http")
async def require_demo_session(request: Request, call_next):
    public = {"/api/health", "/api/config", "/api/auth/demo-login", "/api/auth/me", "/api/auth/logout"}
    if request.url.path.startswith("/api/") and request.url.path not in public and request.method != "OPTIONS":
        if not auth.current_user(request):
            return JSONResponse({"detail": "Sign in to continue."}, status_code=401)
        if request.method not in {"GET", "HEAD"}:
            origin = request.headers.get("origin")
            if origin and origin not in config.CORS_ORIGINS:
                return JSONResponse({"detail": "Untrusted origin."}, status_code=403)
    return await call_next(request)


app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=True,
)


@app.post("/api/auth/demo-login")
def demo_login(payload: DemoLogin, request: Request, response: Response) -> dict:
    if not auth.authenticate(payload.username, payload.password):
        raise HTTPException(status_code=401, detail="Invalid demo credentials.")
    response.set_cookie(
        auth.COOKIE_NAME, auth.issue_session(), httponly=True,
        secure=request.url.scheme == "https", samesite="lax", max_age=auth.SESSION_SECONDS,
    )
    return {"username": auth.DEMO_USER}


@app.get("/api/auth/me")
def auth_me(request: Request) -> dict:
    username = auth.current_user(request)
    if username is None:
        raise HTTPException(status_code=401, detail="Session expired or not signed in.")
    return {"username": username}


@app.post("/api/auth/logout")
def auth_logout(response: Response) -> dict:
    response.delete_cookie(auth.COOKIE_NAME, samesite="lax")
    return {"ok": True}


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
        "scoring_method": MODEL_VERSION,
        "note": "Raw assessments use XGBoost trained on the synthetic college dataset. "
        "Indicator benchmarks and quick-score weights are prototype assumptions; "
        "indicator points do not add up to the model prediction.",
    }


@app.post("/api/assess", response_model=ScoreResponse)
def assess(payload: RawAssessment) -> dict:
    """Full assessment from raw monthly totals (normalise, score, analyse, store)."""
    return service.assess_raw(payload)


@app.get("/api/assessments/{assessment_id}", response_model=ScoreResponse)
def get_assessment(assessment_id: int) -> dict:
    result = service.get_assessment_result(assessment_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Assessment not found.")
    return result


@app.post("/api/assessments/upload")
async def upload_assessments(request: Request) -> dict:
    """Validate a CSV and save each monthly raw-data assessment."""
    chunks = []
    size = 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > MAX_CSV_BYTES:
            raise HTTPException(status_code=413, detail="CSV file must be 5 MB or smaller.")
        chunks.append(chunk)
    content = b"".join(chunks)
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(status_code=422, detail="CSV must use UTF-8 encoding.") from exc

    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise HTTPException(status_code=422, detail="CSV must include a header row.")
    headers = [header.strip() if header else "" for header in reader.fieldnames]
    if len(headers) != len(set(headers)):
        raise HTTPException(status_code=422, detail="CSV contains duplicate column names.")
    missing = CSV_REQUIRED_FIELDS - set(headers)
    unknown = set(headers) - CSV_REQUIRED_FIELDS - CSV_OPTIONAL_FIELDS
    if missing or unknown:
        details = []
        if missing:
            details.append(f"Missing required columns: {', '.join(sorted(missing))}.")
        if unknown:
            details.append(f"Unsupported columns: {', '.join(sorted(unknown))}.")
        raise HTTPException(status_code=422, detail=" ".join(details))

    reader.fieldnames = headers
    payloads = []
    seen_periods = set()
    for row_number, row in enumerate(reader, start=2):
        if row_number > MAX_CSV_ROWS + 1:
            raise HTTPException(
                status_code=413, detail=f"CSV must contain no more than {MAX_CSV_ROWS} data rows."
            )
        if not row or all(not (value or "").strip() for value in row.values() if value is not None):
            continue
        if None in row:
            raise HTTPException(
                status_code=422, detail=f"Row {row_number} has more values than the header."
            )
        values = {key: value.strip() if value is not None else "" for key, value in row.items()}
        if not values.get("carbon_tco2e"):
            values.pop("carbon_tco2e", None)
        try:
            payload = RawAssessment.model_validate(values)
        except ValidationError as exc:
            errors = [
                {
                    "field": ".".join(str(part) for part in error["loc"]),
                    "message": error["msg"],
                }
                for error in exc.errors()
            ]
            raise HTTPException(
                status_code=422,
                detail={"message": f"Invalid data in CSV row {row_number}.", "errors": errors},
            ) from exc
        identity = (payload.institution, payload.period)
        if identity in seen_periods:
            raise HTTPException(
                status_code=422,
                detail=f"CSV contains duplicate institution/month in row {row_number}.",
            )
        seen_periods.add(identity)
        payloads.append(payload)

    if not payloads:
        raise HTTPException(status_code=422, detail="CSV contains no assessment rows.")

    for payload in payloads:
        service.assess_raw(payload)
    return {
        "imported": len(payloads),
        "institutions": sorted({payload.institution for payload in payloads}),
    }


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
def delete_history(assessment_id: int) -> Response:
    if not db.delete_assessment(assessment_id):
        raise HTTPException(status_code=404, detail="Assessment not found")
    return Response(status_code=204)
