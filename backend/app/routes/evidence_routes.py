from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
import uuid
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from app.core.config import settings
from app.core.database import get_db, save_snapshot
from app.core.security import get_current_user, require_roles
from app.models.schemas import ReviewDecisionRequest, VerifyResolutionRequest
from app.services.cv_service import compare_before_after_images, validate_and_process_video

router = APIRouter(tags=["Evidence & Visual Verification"])

ALLOWED_IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_VIDEO_EXT = {".mp4", ".webm", ".mov", ".avi"}


def _save_upload(upload: UploadFile, allowed_exts: set[str], prefix: str) -> tuple[Path, str]:
    ext = Path(upload.filename or "").suffix.lower()
    if ext not in allowed_exts:
        raise HTTPException(status_code=400, detail=f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(allowed_exts))}")
    data = upload.file.read()
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    if len(data) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(data) > max_bytes:
        raise HTTPException(status_code=413, detail=f"File exceeds {settings.MAX_UPLOAD_MB} MB limit.")

    safe_name = f"{prefix}_{uuid.uuid4().hex[:10]}{ext}"
    dest = settings.UPLOAD_DIR / safe_name
    dest.write_bytes(data)
    return dest, f"/uploads/{safe_name}"


@router.post("/api/evidence/upload")
def upload_photo_evidence(
    complaint_id: Optional[str] = Form(default=None),
    evidence_role: str = Form(default="after"),
    evidence_lat: Optional[float] = Form(default=None),
    evidence_lng: Optional[float] = Form(default=None),
    file: UploadFile = File(...),
    user: dict = Depends(get_current_user),
):
    dest, public_url = _save_upload(file, ALLOWED_IMAGE_EXT, f"{evidence_role}")
    db = get_db()
    now = datetime.now(timezone.utc).isoformat()

    if complaint_id:
        doc = db.complaints.find_one({"id": complaint_id})
        if not doc:
            raise HTTPException(status_code=404, detail="Complaint not found.")
        field = "before_image_url" if evidence_role == "before" else "after_image_url"
        timeline = list(doc.get("timeline", []))
        timeline.append({
            "time": now,
            "actor": user["name"],
            "action": f"Uploaded {evidence_role} photo",
            "note": f"Saved {dest.name}",
        })
        new_status = "EVIDENCE_SUBMITTED" if evidence_role == "after" else doc.get("status")
        db.complaints.update_one(
            {"id": complaint_id},
            {"$set": {field: public_url, "status": new_status, "updated_at": now, "timeline": timeline}},
        )
        save_snapshot()

    return {
        "file_url": public_url,
        "evidence_role": evidence_role,
        "evidence_lat": evidence_lat,
        "evidence_lng": evidence_lng,
        "uploaded_at": now,
    }


@router.post("/api/evidence/video-upload")
def upload_video_evidence(
    complaint_id: str = Form(...),
    evidence_lat: Optional[float] = Form(default=None),
    evidence_lng: Optional[float] = Form(default=None),
    file: UploadFile = File(...),
    user: dict = Depends(require_roles(["officer", "admin"])),
):
    db = get_db()
    doc = db.complaints.find_one({"id": complaint_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    dest, public_url = _save_upload(file, ALLOWED_VIDEO_EXT, f"vid_{complaint_id}")
    existing_hashes = {
        ev.get("sha256") for ev in db.evidence_records.find({"type": "video"}) if ev.get("sha256")
    }
    report = validate_and_process_video(
        video_path=dest,
        complaint_lat=doc["lat"],
        complaint_lng=doc["lng"],
        evidence_lat=evidence_lat,
        evidence_lng=evidence_lng,
        geofence_radius_m=settings.GEOFENCE_RADIUS_METERS,
        existing_hashes=existing_hashes,
        output_prefix=f"thumb_{complaint_id}_{uuid.uuid4().hex[:5]}",
    )

    now = datetime.now(timezone.utc).isoformat()
    ev_id = f"VID-{uuid.uuid4().hex[:8].upper()}"
    ev_doc = {
        "id": ev_id,
        "complaint_id": complaint_id,
        "type": "video",
        "video_url": public_url,
        "server_upload_timestamp": now,
        "submitted_by": user["id"],
        "evidence_lat": evidence_lat,
        "evidence_lng": evidence_lng,
        **report,
    }
    db.evidence_records.insert_one(ev_doc)

    next_status = "MANUAL_REVIEW" if report["manual_review_required"] else "EVIDENCE_SUBMITTED"
    timeline = list(doc.get("timeline", []))
    timeline.append({
        "time": now,
        "actor": user["name"],
        "action": f"Uploaded Geo-Fenced Video ({report['gps_status']})",
        "note": f"SHA-256: {report['sha256'][:12]}… · Flags: {len(report['flags'])}",
    })
    db.complaints.update_one(
        {"id": complaint_id},
        {"$set": {"video_evidence_url": public_url, "status": next_status, "updated_at": now, "timeline": timeline}},
    )
    save_snapshot()
    ev_doc.pop("_id", None)
    return {"evidence": ev_doc, "complaint_status": next_status}


@router.post("/api/ai/verify-resolution")
def verify_resolution(
    payload: VerifyResolutionRequest,
    user: dict = Depends(require_roles(["officer", "admin"])),
):
    db = get_db()
    doc = db.complaints.find_one({"id": payload.complaint_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    def _resolve_upload(url_or_path: Optional[str], fallback: str) -> Path:
        raw = url_or_path or fallback
        name = Path(raw).name
        candidate = settings.UPLOAD_DIR / name
        if not candidate.exists():
            candidate = settings.UPLOAD_DIR / Path(fallback).name
        return candidate

    before_path = _resolve_upload(payload.before_image_path or doc.get("before_image_url"), "demo_before.jpg")
    after_path = _resolve_upload(payload.after_image_path or doc.get("after_image_url"), "demo_after.jpg")

    cv_res = compare_before_after_images(
        before_path=before_path,
        after_path=after_path,
        complaint_lat=doc["lat"],
        complaint_lng=doc["lng"],
        evidence_lat=payload.evidence_lat,
        evidence_lng=payload.evidence_lng,
        output_prefix=f"cv_{payload.complaint_id}_{uuid.uuid4().hex[:5]}",
    )

    now = datetime.now(timezone.utc).isoformat()
    verdict = cv_res["verdict"]
    next_status = "PENDING_CITIZEN_VERIFICATION" if verdict == "LIKELY_RESOLVED" else "MANUAL_REVIEW"

    ev_doc = {
        "id": f"CV-{uuid.uuid4().hex[:8].upper()}",
        "complaint_id": payload.complaint_id,
        "type": "photo_cv_audit",
        "before_image_url": f"/uploads/{before_path.name}",
        "after_image_url": f"/uploads/{after_path.name}",
        "submitted_by": user["id"],
        "submitted_at": now,
        **cv_res,
    }
    db.evidence_records.insert_one(ev_doc)

    timeline = list(doc.get("timeline", []))
    timeline.append({
        "time": now,
        "actor": "OpenCV Audit Service",
        "action": f"CV Verdict: {verdict}",
        "note": cv_res["explanation"],
    })
    db.complaints.update_one(
        {"id": payload.complaint_id},
        {
            "$set": {
                "after_image_url": f"/uploads/{after_path.name}",
                "status": next_status,
                "cv_audit": cv_res,
                "updated_at": now,
                "timeline": timeline,
            }
        },
    )

    if next_status == "PENDING_CITIZEN_VERIFICATION":
        db.notifications.insert_one({
            "id": f"NTF-{uuid.uuid4().hex[:6].upper()}",
            "user_id": doc["citizen_id"],
            "complaint_id": payload.complaint_id,
            "message": f"Your complaint #{payload.complaint_id} has been marked as resolved. Is the problem actually fixed?",
            "read": False,
            "created_at": now,
        })

    save_snapshot()
    ev_doc.pop("_id", None)
    return {"cv_result": cv_res, "next_status": next_status, "evidence_record": ev_doc}


@router.post("/api/evidence/manual-review")
def manual_review_override(
    payload: ReviewDecisionRequest,
    user: dict = Depends(require_roles(["officer", "admin"])),
):
    db = get_db()
    doc = db.complaints.find_one({"id": payload.complaint_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    now = datetime.now(timezone.utc).isoformat()
    status_map = {
        "APPROVE_TO_CITIZEN": "PENDING_CITIZEN_VERIFICATION",
        "RETURN_FOR_REWORK": "IN_PROGRESS",
        "ESCALATE_TO_SENIOR": "ESCALATED",
    }
    next_status = status_map[payload.decision]
    timeline = list(doc.get("timeline", []))
    timeline.append({
        "time": now,
        "actor": f"{user['name']} (Human Reviewer)",
        "action": f"Manual Review: {payload.decision}",
        "note": payload.reason,
    })
    db.complaints.update_one(
        {"id": payload.complaint_id},
        {"$set": {"status": next_status, "updated_at": now, "timeline": timeline}},
    )
    db.audit_logs.insert_one({
        "id": f"AUD-{uuid.uuid4().hex[:8].upper()}",
        "actor_id": user["id"],
        "action": f"MANUAL_REVIEW_{payload.decision}",
        "target_id": payload.complaint_id,
        "details": payload.reason,
        "timestamp": now,
    })
    save_snapshot()
    return {"complaint_id": payload.complaint_id, "status": next_status, "decision": payload.decision}
