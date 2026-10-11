"""Rule-based recommendations ranked by how many Eco Score points they could win."""

from __future__ import annotations

from .config import (
    HIGH_PRIORITY_BELOW,
    INDICATOR_KEYS,
    INDICATOR_MAP,
    MEDIUM_PRIORITY_BELOW,
    STRENGTH_AT_OR_ABOVE,
)

MAX_RECOMMENDATIONS = 5


def build_recommendations(
    scores: dict[str, float], weights: dict[str, float]
) -> list[dict]:
    """Recommend actions for weak indicators.

    ``potential_gain`` is the Eco Score improvement available if that indicator
    were lifted to 100, so the list is ordered by real impact, not just by the
    lowest raw score.
    """
    recs = []
    for key in INDICATOR_KEYS:
        score = scores[key]
        if score >= MEDIUM_PRIORITY_BELOW:
            continue
        ind = INDICATOR_MAP[key]
        recs.append(
            {
                "indicator": key,
                "label": ind.label,
                "score": round(score, 1),
                "priority": "high" if score < HIGH_PRIORITY_BELOW else "medium",
                "potential_gain": round(weights[key] * (100.0 - score), 1),
                "message": ind.tip,
            }
        )
    recs.sort(key=lambda r: r["potential_gain"], reverse=True)
    return recs[:MAX_RECOMMENDATIONS]


def build_strengths(scores: dict[str, float]) -> list[dict]:
    strengths = [
        {"indicator": k, "label": INDICATOR_MAP[k].label, "score": round(scores[k], 1)}
        for k in INDICATOR_KEYS
        if scores[k] >= STRENGTH_AT_OR_ABOVE
    ]
    strengths.sort(key=lambda s: s["score"], reverse=True)
    return strengths
