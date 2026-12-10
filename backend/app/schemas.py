"""Pydantic request/response models with input validation."""

from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .config import INDICATOR_KEYS


def _check_weights(weights: Optional[dict[str, float]]) -> Optional[dict[str, float]]:
    if weights is None:
        return None
    unknown = set(weights) - set(INDICATOR_KEYS)
    if unknown:
        raise ValueError(f"unknown weight keys: {sorted(unknown)}")
    if any(w < 0 for w in weights.values()):
        raise ValueError("weights must not be negative")
    return weights


class RawAssessment(BaseModel):
    """Monthly raw totals for one institution (or department / block)."""

    model_config = ConfigDict(allow_inf_nan=False)

    institution: str = Field(min_length=1, max_length=120)
    period: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$", description="YYYY-MM")
    occupants: int = Field(gt=0, le=1_000_000, description="Students + staff on campus")
    electricity_kwh: float = Field(gt=0, description="Total electricity consumed (kWh)")
    renewable_kwh: float = Field(ge=0, description="Part of the above supplied by renewables (kWh)")
    water_kl: float = Field(ge=0, description="Water consumed (kilolitres)")
    waste_kg: float = Field(gt=0, description="Total waste generated (kg)")
    recycled_kg: float = Field(ge=0, description="Waste recycled or composted (kg)")
    paper_reams: float = Field(ge=0, description="Paper consumed (500-sheet reams)")
    green_cover_pct: float = Field(ge=0, le=100, description="Green cover as % of campus area")
    carbon_tco2e: Optional[float] = Field(
        default=None, ge=0,
        description="Measured emissions (tonnes CO2e). Estimated when omitted.",
    )
    weights: Optional[dict[str, float]] = Field(
        default=None, description="Optional custom indicator weights (renormalised to sum to 1)"
    )
    save: bool = Field(default=True, description="Store this assessment in the history")

    @field_validator("institution")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("institution must not be blank")
        return v

    @field_validator("weights")
    @classmethod
    def _weights_ok(cls, v):
        return _check_weights(v)

    @model_validator(mode="after")
    def _consistency(self):
        if self.weights is not None:
            raise ValueError("Custom weights apply only to quick scores; raw assessments use the trained model")
        if self.renewable_kwh > self.electricity_kwh:
            raise ValueError("renewable_kwh cannot exceed electricity_kwh")
        if self.recycled_kg > self.waste_kg:
            raise ValueError("recycled_kg cannot exceed waste_kg")
        return self


class QuickScoreRequest(BaseModel):
    """Already-normalised 0-100 indicator scores (quick mode)."""

    electricity_score: float = Field(ge=0, le=100)
    renewable_energy_score: float = Field(ge=0, le=100)
    water_score: float = Field(ge=0, le=100)
    waste_score: float = Field(ge=0, le=100)
    recycling_score: float = Field(ge=0, le=100)
    paper_score: float = Field(ge=0, le=100)
    green_cover_score: float = Field(ge=0, le=100)
    carbon_score: float = Field(ge=0, le=100)
    weights: Optional[dict[str, float]] = None

    @field_validator("weights")
    @classmethod
    def _weights_ok(cls, v):
        return _check_weights(v)


class IndicatorResult(BaseModel):
    key: str
    label: str
    unit: str
    higher_is_better: bool
    value: Optional[float] = None
    score: float
    weight: float
    contribution: Optional[float] = None


class Recommendation(BaseModel):
    indicator: str
    label: str
    score: float
    priority: str
    potential_gain: float
    message: str


class Strength(BaseModel):
    indicator: str
    label: str
    score: float


class Anomaly(BaseModel):
    indicator: str
    label: str
    value: float
    typical: float
    z_score: float
    direction: str
    message: str


class ScoreResponse(BaseModel):
    scoring_method: str = "weighted-indicators"
    id: Optional[int] = None
    institution: Optional[str] = None
    period: Optional[str] = None
    eco_score: float
    category: str
    indicators: list[IndicatorResult]
    recommendations: list[Recommendation]
    strengths: list[Strength]
    anomalies: list[Anomaly] = []
    multivariate_anomaly: Optional[bool] = None
    carbon_estimated: Optional[bool] = None
    saved: bool = False
    predicted_eco_score: Optional[float] = None
    prediction_confidence: Optional[float] = None
    model_version: Optional[str] = None


class HistoryRecord(BaseModel):
    id: int
    institution: str
    period: str
    eco_score: float
    category: str
    scores: dict[str, float]
    metrics: dict[str, float]


class ProjectedPoint(BaseModel):
    period: str
    eco_score: float


class Forecast(BaseModel):
    slope_per_month: float
    trend: str
    projected: list[ProjectedPoint]


class HistoryResponse(BaseModel):
    institution: str
    records: list[HistoryRecord]
    forecast: Optional[Forecast] = None
