from datetime import datetime, timezone
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.database import get_db, save_snapshot
from app.core.security import get_current_user, get_optional_user, mask_citizen_privacy, require_roles
from app.models.schemas import (
    AnalyzeComplaintRequest,
    CitizenDisputeRequest,
    CitizenVerifyRequest,
    CreateComplaintRequest,
    DuplicateCheckRequest,
    ReclassifyRequest,
    StatusUpdateRequest,
)
from app.services.dedupe_recurrence import check_duplicates_for_complaint, evaluate_recurrence_for_location
from app.services.nlp_service import nlp_service

router = APIRouter(tags=["Complaints & AI Triage"])


def _log_audit(actor_id: str, action: str, target_id: str, details: str):
    db = get_db()
    db.audit_logs.insert_one({
        "id": f"AUD-{uuid.uuid4().hex[:8].upper()}",
        "actor_id": actor_id,
        "action": action,
        "target_id": target_id,
        "details": details,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })


@router.post("/api/ai/analyze-complaint")
def analyze_complaint(payload: AnalyzeComplaintRequest):
    rec = evaluate_recurrence_for_location(payload.lat, payload.lng)
    analysis = nlp_service.analyze(
        description=payload.description,
        location_context=payload.location_context or "urban_street",
        has_photo=payload.has_photo,
        has_video=payload.has_video,
        recurrence_count=max(payload.recurrence_count, rec["recurrence_count"]),
    )
    dupes = check_duplicates_for_complaint(
        description=payload.description,
        category=analysis["category"],
        lat=payload.lat,
        lng=payload.lng,
    )
    return {
        "analysis": analysis,
        "duplicates": dupes,
        "recurrence": rec,
    }


@router.post("/api/complaints/check-duplicates")
def check_duplicates(payload: DuplicateCheckRequest):
    return check_duplicates_for_complaint(
        description=payload.description,
        category=payload.category,
        lat=payload.lat,
        lng=payload.lng,
        radius_meters=payload.radius_meters,
    )


@router.post("/api/complaints", status_code=status.HTTP_201_CREATED)
def create_complaint(payload: CreateComplaintRequest, user: dict = Depends(get_current_user)):
    db = get_db()
    now = datetime.now(timezone.utc).isoformat()
    cid = f"CS-{uuid.uuid4().hex[:6].upper()}"

    uploaded_imgs = list(payload.before_image_urls or [])
    if payload.before_image_url and payload.before_image_url not in uploaded_imgs:
        uploaded_imgs.insert(0, payload.before_image_url)

    rec = evaluate_recurrence_for_location(payload.lat, payload.lng)
    ai = nlp_service.analyze(
        description=payload.description,
        location_context=payload.location_context or "urban_street",
        has_photo=len(uploaded_imgs) > 0,
        has_video=(payload.input_mode == "video"),
        recurrence_count=rec["recurrence_count"],
    )
    chosen_category = payload.category or ai["category"]
    dupes = check_duplicates_for_complaint(
        description=payload.description,
        category=chosen_category,
        lat=payload.lat,
        lng=payload.lng,
    )

    master_ticket_id = None
    merged_into_existing = False
    if payload.auto_merge and dupes["has_duplicates"]:
        top_match = dupes["matches"][0]
        master_ticket_id = top_match.get("master_ticket_id")
        if master_ticket_id:
            mt = db.master_tickets.find_one({"id": master_ticket_id})
            if mt:
                linked = list(mt.get("linked_complaint_ids", []))
                if cid not in linked:
                    linked.append(cid)
                db.master_tickets.update_one(
                    {"id": master_ticket_id},
                    {"$set": {"linked_complaint_ids": linked}},
                )
                merged_into_existing = True
                db.duplicate_reports.insert_one({
                    "id": f"DUP-{uuid.uuid4().hex[:8].upper()}",
                    "complaint_id": cid,
                    "master_ticket_id": master_ticket_id,
                    "matched_complaint_id": top_match["complaint_id"],
                    "distance_meters": top_match["distance_meters"],
                    "text_similarity": top_match["text_similarity"],
                    "reason": top_match["reason"],
                    "created_at": now,
                })

    if not master_ticket_id:
        master_ticket_id = f"MT-{cid}"
        db.master_tickets.insert_one({
            "id": master_ticket_id,
            "primary_complaint_id": cid,
            "linked_complaint_ids": [cid],
            "title": payload.title or f"{ai['category']} · {payload.ward}",
            "category": ai["category"],
            "department": ai["recommended_department"],
            "severity": ai["severity"],
            "ward": payload.ward or "Ward 14",
            "location": {"type": "Point", "coordinates": [payload.lng, payload.lat]},
            "lat": payload.lat,
            "lng": payload.lng,
            "status": "ASSIGNED",
            "is_demo": False,
            "created_at": now,
        })

    initial_status = "ASSIGNED"
    if ai["severity"] == "CRITICAL":
        db.escalations.insert_one({
            "id": f"ESC-{uuid.uuid4().hex[:6].upper()}",
            "complaint_id": cid,
            "level": "LEVEL_1_SAFETY_TRIAGE",
            "reason": ai["risk_explanation"],
            "status": "ACTIVE",
            "created_at": now,
        })

    doc = {
        "id": cid,
        "master_ticket_id": master_ticket_id,
        "merged_into_existing": merged_into_existing,
        "title": payload.title or f"{chosen_category} ({payload.ward})",
        "description": payload.description,
        "language": ai["language"],
        "preferred_language": payload.preferred_language,
        "category": chosen_category,
        "department": ai["recommended_department"],
        "severity": ai["severity"],
        "risk_score": ai["risk_score"],
        "model_confidence": ai["model_confidence"],
        "status": initial_status,
        "ward": payload.ward or "Ward 14",
        "address": payload.address or "Ward 14",
        "location_context": payload.location_context or "urban_street",
        "input_mode": payload.input_mode,
        "location": {"type": "Point", "coordinates": [payload.lng, payload.lat]},
        "lat": payload.lat,
        "lng": payload.lng,
        "citizen_id": user["id"],
        "citizen_name": user["name"],
        "citizen_email": user["email"],
        "officer_id": "USR-OFF-01",
        "contractor_id": "CON-01" if "Roads" in ai["recommended_department"] else ("CON-03" if "Water" in ai["recommended_department"] else "CON-02"),
        # CRITICAL IMAGE RULE: Never auto-attach a fake or generic image!
        "before_image_urls": uploaded_imgs,
        "before_image_url": uploaded_imgs[0] if uploaded_imgs else None,
        "after_image_url": None,
        "ai_analysis": ai,
        "recurrence_count": rec["recurrence_count"],
        "is_demo": False,
        "created_at": now,
        "updated_at": now,
        "timeline": [
            {"time": now, "actor": user["name"], "action": f"Submitted ({ai['language']})", "note": payload.description[:120]},
            {"time": now, "actor": "CivicSense AI", "action": f"Routed to {ai['recommended_department']} · Risk {ai['severity']}", "note": ai["risk_explanation"]},
        ],
    }
    db.complaints.insert_one(doc)
    _log_audit(user["id"], "CREATE_COMPLAINT", cid, f"Category={ai['category']}, MasterTicket={master_ticket_id}")
    save_snapshot()

    clean_doc = dict(doc)
    clean_doc.pop("_id", None)
    return {
        "complaint": clean_doc,
        "duplicates": dupes,
        "recurrence": rec,
    }


@router.get("/api/complaints")
def list_complaints(
    department: Optional[str] = Query(default=None),
    ward: Optional[str] = Query(default=None),
    severity: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    mine_only: bool = Query(default=False),
    viewer: dict | None = Depends(get_optional_user),
):
    db = get_db()
    query: dict = {}
    if department and department != "All":
        query["department"] = {"$regex": department, "$options": "i"}
    if ward and ward != "All":
        query["ward"] = ward
    if severity and severity != "All":
        query["severity"] = severity
    if status_filter and status_filter != "All":
        query["status"] = status_filter
    if mine_only and viewer:
        query["citizen_id"] = viewer["id"]

    items = [mask_citizen_privacy(d, viewer) for d in db.complaints.find(query)]
    items.sort(key=lambda x: x.get("created_at", ""), reverse=True)
    return {"complaints": items, "total": len(items)}


@router.get("/api/complaints/{complaint_id}")
def get_complaint(complaint_id: str, viewer: dict | None = Depends(get_optional_user)):
    db = get_db()
    doc = db.complaints.find_one({"id": complaint_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    mt = db.master_tickets.find_one({"id": doc.get("master_ticket_id")})
    if mt:
        mt.pop("_id", None)
    evidences = []
    for ev in db.evidence_records.find({"complaint_id": complaint_id}):
        ev.pop("_id", None)
        evidences.append(ev)
    dupes = []
    for dp in db.duplicate_reports.find({"master_ticket_id": doc.get("master_ticket_id")}):
        dp.pop("_id", None)
        dupes.append(dp)
    comm = db.community_verifications.find_one({"complaint_id": complaint_id})
    if comm:
        comm.pop("_id", None)
        comm["votes"] = [
            {k: v for k, v in vt.items() if k != "user_id"} for vt in comm.get("votes", [])
        ]
    return {
        "complaint": mask_citizen_privacy(doc, viewer),
        "master_ticket": mt,
        "evidence_records": evidences,
        "duplicate_links": dupes,
        "community_verification": comm,
    }


@router.patch("/api/complaints/{complaint_id}/status")
def update_status(
    complaint_id: str,
    payload: StatusUpdateRequest,
    user: dict = Depends(require_roles(["officer", "admin"])),
):
    db = get_db()
    doc = db.complaints.find_one({"id": complaint_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    if payload.status == "CITIZEN_VERIFIED" and user["role"] != "admin":
        raise HTTPException(
            status_code=403,
            detail="Officers cannot unilaterally mark a complaint Citizen Verified without evidence & verification.",
        )

    now = datetime.now(timezone.utc).isoformat()
    timeline = list(doc.get("timeline", []))
    timeline.append({
        "time": now,
        "actor": f"{user['name']} ({user['role']})",
        "action": f"Status → {payload.status}",
        "note": payload.note or "Status updated",
    })
    updates = {"status": payload.status, "updated_at": now, "timeline": timeline}
    if payload.officer_id:
        updates["officer_id"] = payload.officer_id
    if payload.contractor_id:
        updates["contractor_id"] = payload.contractor_id

    db.complaints.update_one({"id": complaint_id}, {"$set": updates})
    _log_audit(user["id"], "UPDATE_STATUS", complaint_id, f"New status={payload.status}")
    save_snapshot()
    updated = db.complaints.find_one({"id": complaint_id})
    return {"complaint": mask_citizen_privacy(updated, user)}


@router.patch("/api/complaints/{complaint_id}/classify")
def reclassify_complaint(
    complaint_id: str,
    payload: ReclassifyRequest,
    user: dict = Depends(require_roles(["officer", "admin"])),
):
    """Allow authorized officers/admins to correct AI classification with audit logging."""
    db = get_db()
    doc = db.complaints.find_one({"id": complaint_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    now = datetime.now(timezone.utc).isoformat()
    timeline = list(doc.get("timeline", []))
    timeline.append({
        "time": now,
        "actor": f"{user['name']} ({user['role']})",
        "action": f"Reclassified → {payload.category} ({payload.department}, {payload.severity})",
        "note": payload.reason,
    })
    db.complaints.update_one(
        {"id": complaint_id},
        {"$set": {
            "category": payload.category,
            "department": payload.department,
            "severity": payload.severity,
            "updated_at": now,
            "timeline": timeline,
        }},
    )
    _log_audit(user["id"], "AI_RECLASSIFY", complaint_id, f"{payload.category}/{payload.department}/{payload.severity}: {payload.reason}")
    save_snapshot()
    updated = db.complaints.find_one({"id": complaint_id})
    return {"complaint": mask_citizen_privacy(updated, user)}


@router.post("/api/complaints/{complaint_id}/verify")
def citizen_confirm_fix(
    complaint_id: str,
    payload: CitizenVerifyRequest,
    user: dict = Depends(require_roles(["citizen", "admin"])),
):
    db = get_db()
    doc = db.complaints.find_one({"id": complaint_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    now = datetime.now(timezone.utc).isoformat()
    timeline = list(doc.get("timeline", []))
    timeline.append({
        "time": now,
        "actor": user["name"],
        "action": "Citizen Confirmed Resolution",
        "note": payload.explanation or "Verified on site.",
    })
    db.complaints.update_one(
        {"id": complaint_id},
        {"$set": {"status": "CITIZEN_VERIFIED", "verified_at": now, "updated_at": now, "timeline": timeline}},
    )
    if doc.get("master_ticket_id"):
        db.master_tickets.update_one({"id": doc["master_ticket_id"]}, {"$set": {"status": "CITIZEN_VERIFIED"}})
    _log_audit(user["id"], "CITIZEN_VERIFY", complaint_id, "Confirmed fixed -> CITIZEN_VERIFIED")
    save_snapshot()
    return {"status": "CITIZEN_VERIFIED", "complaint_id": complaint_id, "verified_at": now}


@router.post("/api/complaints/{complaint_id}/dispute")
def citizen_dispute_closure(
    complaint_id: str,
    payload: CitizenDisputeRequest,
    user: dict = Depends(require_roles(["citizen", "admin"])),
):
    db = get_db()
    doc = db.complaints.find_one({"id": complaint_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    now = datetime.now(timezone.utc).isoformat()
    timeline = list(doc.get("timeline", []))
    timeline.append({
        "time": now,
        "actor": user["name"],
        "action": "Disputed Resolution (Not Fixed)",
        "note": payload.explanation,
    })

    new_rec = int(doc.get("recurrence_count", 0)) + 1
    db.complaints.update_one(
        {"id": complaint_id},
        {
            "$set": {
                "status": "ESCALATED",
                "recurrence_count": new_rec,
                "updated_at": now,
                "timeline": timeline,
            }
        },
    )
    dispute_doc = {
        "id": f"DSP-{uuid.uuid4().hex[:6].upper()}",
        "complaint_id": complaint_id,
        "citizen_id": user["id"],
        "explanation": payload.explanation,
        "dispute_image_url": payload.dispute_image_url,
        "escalation_level": "SENIOR_WARD_ENGINEER",
        "status": "OPEN_ESCALATION",
        "created_at": now,
    }
    db.disputes.insert_one(dispute_doc)
    db.escalations.insert_one({
        "id": f"ESC-{uuid.uuid4().hex[:6].upper()}",
        "complaint_id": complaint_id,
        "level": "LEVEL_2_SENIOR_OFFICER",
        "reason": f"Citizen reported Not Fixed: {payload.explanation}",
        "status": "ACTIVE",
        "created_at": now,
    })
    _log_audit(user["id"], "CITIZEN_DISPUTE", complaint_id, f"Reopened & escalated: {payload.explanation}")
    save_snapshot()
    dispute_doc.pop("_id", None)
    return {"status": "ESCALATED", "dispute": dispute_doc}


@router.get("/api/notifications")
def get_notifications(user: dict = Depends(get_current_user)):
    db = get_db()
    items = []
    for n in db.notifications.find({"user_id": user["id"]}):
        n.pop("_id", None)
        items.append(n)
    return {"notifications": items}
