"""Indicator definitions, benchmarks, weights and category cut-offs.

IMPORTANT: every benchmark, weight and emission factor in this file is a
*prototype assumption* chosen so the score behaves sensibly for a typical
Indian college campus. They are not an official certification standard.
Validate them with a sustainability expert before institutional use.
"""

from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Indicator:
    key: str
    label: str
    unit: str
    higher_is_better: bool
    best: float   # metric value that earns a score of 100
    worst: float  # metric value that earns a score of 0
    weight: float
    tip: str


# Weights sum to 1.0
INDICATORS: tuple[Indicator, ...] = (
    Indicator(
        "electricity", "Electricity use", "kWh / person / month",
        higher_is_better=False, best=8, worst=60, weight=0.15,
        tip="Switch remaining lighting to LED, set air-conditioning to 24-26 C, "
            "add occupancy sensors and run an equipment shut-down drive.",
    ),
    Indicator(
        "renewable_energy", "Renewable energy share", "% of electricity",
        higher_is_better=True, best=75, worst=0, weight=0.15,
        tip="Add rooftop solar, sign a renewable power-purchase agreement, or "
            "use solar water heaters in hostels and canteens.",
    ),
    Indicator(
        "water", "Water use", "litres / person / day",
        higher_is_better=False, best=25, worst=135, weight=0.15,
        tip="Fix leaks, fit low-flow taps and dual-flush cisterns, harvest "
            "rainwater and reuse treated greywater for gardening.",
    ),
    Indicator(
        "waste", "Waste generation", "g / person / day",
        higher_is_better=False, best=25, worst=250, weight=0.10,
        tip="Ban single-use plastics, set up a canteen food-waste audit and "
            "promote reusable containers and bottles.",
    ),
    Indicator(
        "recycling", "Recycling rate", "% of waste",
        higher_is_better=True, best=80, worst=0, weight=0.15,
        tip="Introduce colour-coded segregation bins, compost wet waste "
            "on campus and tie up with an authorised recycler.",
    ),
    Indicator(
        "paper", "Paper use", "sheets / person / month",
        higher_is_better=False, best=20, worst=300, weight=0.05,
        tip="Move notices, assignments and circulars online, default to "
            "double-sided printing and reuse single-sided sheets.",
    ),
    Indicator(
        "green_cover", "Green cover", "% of campus area",
        higher_is_better=True, best=33, worst=0, weight=0.10,
        tip="Run plantation drives with native species, create green "
            "corridors and convert unused paved areas into gardens.",
    ),
    Indicator(
        "carbon", "Carbon footprint", "kg CO2e / person / month",
        higher_is_better=False, best=5, worst=40, weight=0.15,
        tip="Cut grid electricity use, increase renewables, promote public "
            "transport / carpooling and reduce landfilled waste.",
    ),
)

INDICATOR_MAP: dict[str, Indicator] = {i.key: i for i in INDICATORS}
INDICATOR_KEYS: tuple[str, ...] = tuple(i.key for i in INDICATORS)
DEFAULT_WEIGHTS: dict[str, float] = {i.key: i.weight for i in INDICATORS}

# (minimum score, label) checked from the top.
CATEGORIES: tuple[tuple[float, str], ...] = (
    (80.0, "Excellent"),
    (60.0, "Good"),
    (40.0, "Moderate"),
    (0.0, "Needs Improvement"),
)

# Emission factors used only when the user does not supply their own carbon figure.
# Grid factor is roughly the Indian grid average; both are configurable.
GRID_EMISSION_FACTOR = float(os.getenv("ECO_GRID_EMISSION_FACTOR", "0.71"))        # kg CO2e / kWh
LANDFILL_EMISSION_FACTOR = float(os.getenv("ECO_LANDFILL_EMISSION_FACTOR", "0.5"))  # kg CO2e / kg waste

SHEETS_PER_REAM = 500

# Anomaly detection tuning
MIN_HISTORY_FOR_ZSCORE = 4
MIN_HISTORY_FOR_DETREND = 6
MIN_HISTORY_FOR_ISOLATION_FOREST = 12
ROBUST_Z_THRESHOLD = 3.5
# Practical significance: ignore statistically odd but tiny deviations (< 15% off expected).
MIN_RELATIVE_DEVIATION = 0.15

# Recommendation thresholds
HIGH_PRIORITY_BELOW = 40.0
MEDIUM_PRIORITY_BELOW = 60.0
STRENGTH_AT_OR_ABOVE = 80.0

DB_PATH = os.getenv(
    "ECO_DB_PATH",
    os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "eco.db"),
)
DB_URL = os.getenv("ECO_DB_URL")
CORS_ORIGINS = [
    o.strip()
    for o in os.getenv(
        "ECO_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if o.strip()
]
