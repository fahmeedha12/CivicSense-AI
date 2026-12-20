from datetime import datetime, timedelta, timezone
from typing import List, Optional
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.core.database import geo_near_complaints, get_db


def compute_text_similarity(text_a: str, text_b: str) -> float:
    if not text_a or not text_b:
        return 0.0
    vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 4))
    mat = vec.fit_transform([text_a.lower(), text_b.lower()])
    sim = cosine_similarity(mat[0:1], mat[1:2])[0][0]
    return round(float(sim), 3)


def check_duplicates_for_complaint(
    description: str,
    category: Optional[str],
    lat: float,
    lng: float,
    radius_meters: int = 150,
    time_window_days: int = 30,
) -> dict:
    """
    Smart Duplicate Detection Engine:
    1. Geographic proximity via MongoDB 2dsphere ($nearSphere / haversine fallback)
    2. Semantic text similarity via scikit-learn TF-IDF + cosine similarity
    3. Category & time-window matching (never merges unrelated issues just because they are nearby)
    """
    open_statuses = {
        "SUBMITTED", "ASSIGNED", "IN_PROGRESS", "EVIDENCE_SUBMITTED",
        "MANUAL_REVIEW", "PENDING_CITIZEN_VERIFICATION", "DISPUTED", "ESCALATED", "REOPENED",
    }
    nearby = geo_near_complaints(lat, lng, radius_meters)
    cutoff = datetime.now(timezone.utc) - timedelta(days=time_window_days)

    matches: List[dict] = []
    for cand in nearby:
        if cand.get("status") not in open_statuses:
            continue
        # Category check — never merge unrelated complaints just because they are nearby
        cand_cat = cand.get("category")
        if category and cand_cat and category != cand_cat:
            continue
        created_str = cand.get("created_at")
        if created_str:
            try:
                created_dt = datetime.fromisoformat(str(created_str).replace("Z", "+00:00"))
                if created_dt.tzinfo is None:
                    created_dt = created_dt.replace(tzinfo=timezone.utc)
                if created_dt < cutoff:
                    continue
            except ValueError:
                pass

        sim = compute_text_similarity(description, cand.get("description", ""))
        dist_m = cand.get("_distance_m", 0.0)
        # Combined match criteria: close GPS + semantic similarity (or very close <= 45m + same category)
        is_match = (sim >= 0.24) or (dist_m <= 45.0 and cand_cat == category)
        if is_match:
            matches.append({
                "complaint_id": cand["id"],
                "master_ticket_id": cand.get("master_ticket_id"),
                "title": cand.get("title"),
                "description": cand.get("description"),
                "category": cand_cat,
                "status": cand.get("status"),
                "distance_meters": dist_m,
                "text_similarity": sim,
                "reason": (
                    f"Within {dist_m}m geo-radius, same category ({cand_cat}), "
                    f"TF-IDF cosine similarity {int(sim * 100)}%."
                ),
            })

    matches.sort(key=lambda m: (-m["text_similarity"], m["distance_meters"]))
    return {
        "has_duplicates": len(matches) > 0,
        "match_count": len(matches),
        "radius_meters": radius_meters,
        "matches": matches[:8],
        "rule_note": "Unrelated categories are never merged even when geographically adjacent.",
    }


def evaluate_recurrence_for_location(lat: float, lng: float, category: Optional[str] = None, radius_meters: int = 120) -> dict:
    """
    Location-Based Repeat Complaint Engine:
    Tracks previously reported/closed complaints near (lat, lng) to surface chronic infrastructure failures.
    """
    nearby_all = geo_near_complaints(lat, lng, radius_meters)
    db = get_db()
    prior_resolved = [
        c for c in nearby_all
        if c.get("status") in ("CITIZEN_VERIFIED", "DISPUTED", "REOPENED", "ESCALATED")
        and (not category or c.get("category") == category)
    ]
    total_nearby = [
        c for c in nearby_all if (not category or c.get("category") == category)
    ]
    failed_repairs = [
        c for c in nearby_all if c.get("status") in ("DISPUTED", "REOPENED", "ESCALATED")
    ]
    rec_records = list(db.recurrence_history.find({}))

    recurrence_count = len(prior_resolved)
    # Proposed recurrence scoring formula (clearly marked proposed until calibrated)
    raw_score = min(100, recurrence_count * 24 + len(failed_repairs) * 18 + len(total_nearby) * 6)
    is_hotspot = recurrence_count >= 2 or len(failed_repairs) >= 1 or len(total_nearby) >= 3

    return {
        "recurrence_count": recurrence_count,
        "nearby_total_reports": len(total_nearby),
        "failed_repair_count": len(failed_repairs),
        "recurrence_score": raw_score,
        "is_chronic_hotspot": is_hotspot,
        "priority_recommendation": (
            "ELEVATE TO ROOT-CAUSE ENGINEERING AUDIT (Proposed Threshold)"
            if is_hotspot
            else "Standard monitoring"
        ),
        "historical_timeline": [
            {
                "complaint_id": c["id"],
                "status": c.get("status"),
                "severity": c.get("severity"),
                "created_at": c.get("created_at"),
                "distance_meters": c.get("_distance_m"),
            }
            for c in total_nearby[:6]
        ],
        "stored_recurrence_logs": len(rec_records),
        "formula_status": "PROPOSED_WEIGHTS_PENDING_PILOT_CALIBRATION",
    }
