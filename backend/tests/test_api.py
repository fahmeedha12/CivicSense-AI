import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.core.database import init_db
from app.main import app
from app.services.seed_data import seed_demo_data


@pytest.fixture(scope="module")
def client():
    settings.ENV = "test"
    init_db(force_mock=True)
    seed_demo_data(force=True)
    with TestClient(app) as c:
        yield c


def _login(client: TestClient, identifier: str, password: str = "Demo@1234") -> str:
    res = client.post("/api/auth/login", json={"identifier": identifier, "password": password})
    assert res.status_code == 200
    return res.json()["access_token"]


def test_health_and_unique_demo_images(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200

    lst = client.get("/api/complaints")
    assert lst.status_code == 200
    complaints = lst.json()["complaints"]
    assert len(complaints) >= 32
    # Every demo complaint must have its own category-specific image (not all the same pothole photo!)
    demo_imgs = [c["before_image_url"] for c in complaints if c.get("is_demo")]
    assert len(set(demo_imgs)) >= 30


def test_register_with_custom_name_and_photoless_complaint(client: TestClient):
    reg = client.post("/api/auth/register", json={
        "name": "Karthik Narayanan",
        "email": "karthik.test@example.com",
        "mobile": "9876543210",
        "password": "Password123",
        "confirm_password": "Password123",
        "preferred_language": "ta",
    })
    assert reg.status_code == 201
    assert reg.json()["user"]["name"] == "Karthik Narayanan"
    tok = reg.json()["access_token"]

    # Submit a complaint WITHOUT uploading any photo -> must NOT auto-attach a fake image!
    no_photo = client.post(
        "/api/complaints",
        json={
            "description": "Streetlight not working near park gate",
            "lat": 13.0762,
            "lng": 80.2722,
            "ward": "Ward 10",
        },
        headers={"Authorization": f"Bearer {tok}"},
    )
    assert no_photo.status_code == 201
    comp = no_photo.json()["complaint"]
    assert comp["citizen_name"] == "Karthik Narayanan"
    assert comp["before_image_url"] is None
    assert comp["before_image_urls"] == []


def test_tamil_hindi_and_critical_risk_nlp(client: TestClient):
    ta = client.post("/api/ai/analyze-complaint", json={
        "description": "எங்க தெருவில் சாக்கடை நீர் தேங்கி இருக்கு.",
        "lat": 13.0842,
        "lng": 80.2681,
    })
    assert ta.status_code == 200
    assert ta.json()["analysis"]["language"] == "Tamil"
    assert ta.json()["analysis"]["category"] == "Drainage and sewage"

    hi = client.post("/api/ai/analyze-complaint", json={
        "description": "मुख्य सड़क पर गहरा गड्ढा है जिससे दुर्घटना हो सकती है",
        "lat": 13.0830,
        "lng": 80.2710,
    })
    assert hi.status_code == 200
    assert hi.json()["analysis"]["language"] == "Hindi"
    assert hi.json()["analysis"]["category"] == "Road damage and potholes"

    crit = client.post("/api/ai/analyze-complaint", json={
        "description": "Flooded street with suspected electrical leakage near school pole.",
        "lat": 13.0865,
        "lng": 80.2742,
        "location_context": "school_zone",
    })
    assert crit.status_code == 200
    cdata = crit.json()["analysis"]
    assert cdata["severity"] == "CRITICAL"
    assert cdata["human_review_recommended"] is True
    assert "CANNOT confirm" in cdata["safety_disclaimer"]


def test_rbac_reclassify_video_community_dispute(client: TestClient):
    cit_tok = _login(client, "citizen@civicsense.ai")
    off_tok = _login(client, "officer@civicsense.ai")
    adm_tok = _login(client, "admin@civicsense.ai")

    # Citizen cannot call officer endpoints
    r = client.patch(
        "/api/complaints/CS-1001/status",
        json={"status": "IN_PROGRESS"},
        headers={"Authorization": f"Bearer {cit_tok}"},
    )
    assert r.status_code == 403

    # Officer can reclassify AI prediction
    recls = client.patch(
        "/api/complaints/CS-1001/classify",
        json={
            "category": "Street safety",
            "department": "Traffic & Safety",
            "severity": "CRITICAL",
            "reason": "School crossing safety hazard verified on site.",
        },
        headers={"Authorization": f"Bearer {off_tok}"},
    )
    assert recls.status_code == 200
    assert recls.json()["complaint"]["category"] == "Street safety"

    # Officer uploads video & checks geofence
    vid_path = settings.UPLOAD_DIR / "test_clip.avi"
    fourcc = cv2.VideoWriter_fourcc(*"MJPG")
    out = cv2.VideoWriter(str(vid_path), fourcc, 5.0, (160, 120))
    for _ in range(5):
        out.write(np.full((120, 160, 3), 120, dtype=np.uint8))
    out.release()

    with open(vid_path, "rb") as vf:
        vid_res = client.post(
            "/api/evidence/video-upload",
            data={"complaint_id": "CS-1002", "evidence_lat": "13.0830", "evidence_lng": "80.2710"},
            files={"file": ("repair.avi", vf, "video/avi")},
            headers={"Authorization": f"Bearer {off_tok}"},
        )
    assert vid_res.status_code == 200
    assert vid_res.json()["evidence"]["gps_status"] == "WITHIN_GEOFENCE"

    # Community CANNOT_VERIFY vote
    cv_res = client.post(
        "/api/community/verify",
        json={"complaint_id": "CS-1003", "vote": "CANNOT_VERIFY", "lat": 13.0831, "lng": 80.2711, "comment": "Too dark to confirm"},
        headers={"Authorization": f"Bearer {cit_tok}"},
    )
    assert cv_res.status_code == 200
    assert cv_res.json()["cannot_verify_responses"] == 1

    # Admin analytics
    an = client.get("/api/admin/analytics", headers={"Authorization": f"Bearer {adm_tok}"})
    assert an.status_code == 200
    assert an.json()["kpis"]["total_complaints"] >= 33
