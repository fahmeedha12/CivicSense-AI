import hashlib
from pathlib import Path
from typing import Optional
import cv2
import numpy as np

from app.core.config import settings
from app.core.database import haversine_meters


def compute_sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _compute_ssim(img_a: np.ndarray, img_b: np.ndarray) -> float:
    """Compute grayscale structural similarity (SSIM) using NumPy + OpenCV Gaussian filters."""
    a = img_a.astype(np.float64)
    b = img_b.astype(np.float64)
    c1 = (0.01 * 255) ** 2
    c2 = (0.03 * 255) ** 2
    mu_a = cv2.GaussianBlur(a, (11, 11), 1.5)
    mu_b = cv2.GaussianBlur(b, (11, 11), 1.5)
    mu_a_sq, mu_b_sq, mu_ab = mu_a ** 2, mu_b ** 2, mu_a * mu_b
    sig_a_sq = cv2.GaussianBlur(a ** 2, (11, 11), 1.5) - mu_a_sq
    sig_b_sq = cv2.GaussianBlur(b ** 2, (11, 11), 1.5) - mu_b_sq
    sig_ab = cv2.GaussianBlur(a * b, (11, 11), 1.5) - mu_ab
    num = (2 * mu_ab + c1) * (2 * sig_ab + c2)
    den = (mu_a_sq + mu_b_sq + c1) * (sig_a_sq + sig_b_sq + c2)
    ssim_map = num / np.maximum(den, 1e-8)
    return float(np.clip(np.mean(ssim_map), 0.0, 1.0))


def _assess_image_quality(bgr: np.ndarray) -> dict:
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    blur_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    brightness = float(np.mean(gray))
    is_blurry = blur_var < 35.0
    is_too_dark = brightness < 35.0
    is_overexposed = brightness > 235.0
    quality_ok = not (is_blurry or is_too_dark or is_overexposed)
    issues = []
    if is_blurry:
        issues.append("Low sharpness / motion blur")
    if is_too_dark:
        issues.append("Insufficient lighting")
    if is_overexposed:
        issues.append("Severe overexposure")
    return {
        "blur_score": round(blur_var, 1),
        "brightness": round(brightness, 1),
        "quality_ok": quality_ok,
        "quality_issues": issues,
    }


def _align_images(before_bgr: np.ndarray, after_bgr: np.ndarray) -> tuple[np.ndarray, bool]:
    """Attempt ORB feature homography alignment; fall back cleanly to resized comparison."""
    h, w = before_bgr.shape[:2]
    try:
        g1 = cv2.cvtColor(before_bgr, cv2.COLOR_BGR2GRAY)
        g2 = cv2.cvtColor(after_bgr, cv2.COLOR_BGR2GRAY)
        orb = cv2.ORB_create(400)
        kp1, des1 = orb.detectAndCompute(g1, None)
        kp2, des2 = orb.detectAndCompute(g2, None)
        if des1 is None or des2 is None or len(kp1) < 12 or len(kp2) < 12:
            return after_bgr, False
        bf = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)
        matches = sorted(bf.match(des1, des2), key=lambda m: m.distance)[:40]
        if len(matches) < 10:
            return after_bgr, False
        src_pts = np.float32([kp2[m.trainIdx].pt for m in matches]).reshape(-1, 1, 2)
        dst_pts = np.float32([kp1[m.queryIdx].pt for m in matches]).reshape(-1, 1, 2)
        M, mask = cv2.findHomography(src_pts, dst_pts, cv2.RANSAC, 5.0)
        if M is None or (mask is not None and int(mask.sum()) < 8):
            return after_bgr, False
        aligned = cv2.warpPerspective(after_bgr, M, (w, h))
        return aligned, True
    except Exception:
        return after_bgr, False


def compare_before_after_images(
    before_path: Path,
    after_path: Path,
    complaint_lat: float,
    complaint_lng: float,
    evidence_lat: Optional[float] = None,
    evidence_lng: Optional[float] = None,
    output_prefix: str = "diff",
) -> dict:
    """
    OpenCV + NumPy Before/After Visual Evidence Audit.
    Does NOT treat visual difference alone as proof of successful repair.
    """
    before_bytes = before_path.read_bytes()
    after_bytes = after_path.read_bytes()
    before_hash = compute_sha256(before_bytes)
    after_hash = compute_sha256(after_bytes)

    b_img = cv2.imdecode(np.frombuffer(before_bytes, np.uint8), cv2.IMREAD_COLOR)
    a_img = cv2.imdecode(np.frombuffer(after_bytes, np.uint8), cv2.IMREAD_COLOR)
    if b_img is None or a_img is None:
        return {
            "verdict": "MANUAL_REVIEW_REQUIRED",
            "reason": "One or both images could not be decoded.",
            "quality_ok": False,
        }

    target_size = (640, 480)
    b_res = cv2.resize(b_img, target_size)
    a_res = cv2.resize(a_img, target_size)

    q_before = _assess_image_quality(b_res)
    q_after = _assess_image_quality(a_res)

    a_aligned, aligned_ok = _align_images(b_res, a_res)

    b_gray = cv2.cvtColor(b_res, cv2.COLOR_BGR2GRAY)
    a_gray = cv2.cvtColor(a_aligned, cv2.COLOR_BGR2GRAY)

    ssim_full = _compute_ssim(b_gray, a_gray)

    # Center defect-region ROI (middle 50% x 50% of image)
    h, w = b_gray.shape
    roi_b = b_gray[int(h * 0.25):int(h * 0.75), int(w * 0.25):int(w * 0.75)]
    roi_a = a_gray[int(h * 0.25):int(h * 0.75), int(w * 0.25):int(w * 0.75)]
    ssim_roi = _compute_ssim(roi_b, roi_a)

    diff_gray = cv2.absdiff(b_gray, a_gray)
    changed_ratio = float(np.mean(diff_gray > 28))
    roi_diff_ratio = float(np.mean(cv2.absdiff(roi_b, roi_a) > 28))

    # Generate visual difference heatmap image
    diff_heat = cv2.applyColorMap(cv2.normalize(diff_gray, None, 0, 255, cv2.NORM_MINMAX), cv2.COLORMAP_TURBO)
    blended = cv2.addWeighted(a_aligned, 0.55, diff_heat, 0.45, 0)
    diff_filename = f"{output_prefix}_diff.png"
    diff_out_path = settings.UPLOAD_DIR / diff_filename
    cv2.imwrite(str(diff_out_path), blended)

    # GPS supporting consistency check
    gps_distance_m = None
    gps_consistent = None
    if evidence_lat is not None and evidence_lng is not None:
        gps_distance_m = round(haversine_meters(complaint_lat, complaint_lng, evidence_lat, evidence_lng), 1)
        gps_consistent = gps_distance_m <= settings.GEOFENCE_RADIUS_METERS

    # Decision logic (conservative & honest)
    if before_hash == after_hash:
        verdict = "SUSPICIOUS_EVIDENCE"
        explanation = "After-image SHA-256 hash is identical to the original Before-image."
    elif gps_consistent is False:
        verdict = "SUSPICIOUS_EVIDENCE"
        explanation = (
            f"Submitted GPS ({gps_distance_m}m away) falls outside the {settings.GEOFENCE_RADIUS_METERS}m geofence. "
            "Requires manual verification."
        )
    elif not q_after["quality_ok"]:
        verdict = "MANUAL_REVIEW_REQUIRED"
        explanation = f"After-photo quality warning: {', '.join(q_after['quality_issues'])}."
    elif roi_diff_ratio < 0.06 and ssim_roi > 0.90:
        verdict = "INCOMPLETE_EVIDENCE"
        explanation = "Very low visual change detected in the defect region; hazard may still remain."
    elif ssim_full < 0.25 and not aligned_ok:
        verdict = "MANUAL_REVIEW_REQUIRED"
        explanation = "Significant camera angle or background shift detected; human comparison recommended."
    elif roi_diff_ratio >= 0.14:
        verdict = "LIKELY_RESOLVED"
        explanation = (
            "Noticeable visual change detected in the target defect region with consistent background framing. "
            "Pending citizen/community confirmation."
        )
    else:
        verdict = "MANUAL_REVIEW_REQUIRED"
        explanation = "Moderate or ambiguous visual change detected; routed to human reviewer."

    return {
        "verdict": verdict,
        "explanation": explanation,
        "ssim_full": round(ssim_full, 3),
        "ssim_roi": round(ssim_roi, 3),
        "changed_pixel_ratio": round(changed_ratio, 3),
        "roi_change_ratio": round(roi_diff_ratio, 3),
        "aligned_via_orb": aligned_ok,
        "before_quality": q_before,
        "after_quality": q_after,
        "before_sha256": before_hash,
        "after_sha256": after_hash,
        "gps_distance_m": gps_distance_m,
        "gps_consistent": gps_consistent,
        "diff_image_url": f"/uploads/{diff_filename}",
        "cv_disclaimer": (
            "Visual difference does NOT guarantee a successful repair; "
            "lighting, shadows, or angle changes can affect pixel scores. Human & citizen review remain active."
        ),
    }


def validate_and_process_video(
    video_path: Path,
    complaint_lat: float,
    complaint_lng: float,
    evidence_lat: Optional[float],
    evidence_lng: Optional[float],
    geofence_radius_m: int,
    existing_hashes: set[str],
    output_prefix: str = "vid",
) -> dict:
    """
    INNOVATION 4: Geo-Fenced Video Proof Validation.
    Extracts thumbnail via OpenCV, computes SHA-256 hash, validates geofence & metadata.
    Explicitly states GPS & timestamps do not prevent video editing or replay attacks.
    """
    raw = video_path.read_bytes()
    file_hash = compute_sha256(raw)
    size_bytes = len(raw)

    cap = cv2.VideoCapture(str(video_path))
    is_valid_video = cap.isOpened()
    frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) if is_valid_video else 0
    fps = float(cap.get(cv2.CAP_PROP_FPS)) if is_valid_video else 0.0
    duration_sec = round(frame_count / fps, 2) if fps > 0 else 0.0

    thumb_filename = f"{output_prefix}_thumb.jpg"
    thumb_path = settings.UPLOAD_DIR / thumb_filename
    thumb_ok = False
    if is_valid_video:
        ok, frame = cap.read()
        if ok and frame is not None:
            cv2.imwrite(str(thumb_path), frame)
            thumb_ok = True
        cap.release()

    gps_distance_m = None
    gps_status = "MISSING_GPS"
    if evidence_lat is not None and evidence_lng is not None:
        gps_distance_m = round(haversine_meters(complaint_lat, complaint_lng, evidence_lat, evidence_lng), 1)
        gps_status = "WITHIN_GEOFENCE" if gps_distance_m <= geofence_radius_m else "OUTSIDE_GEOFENCE"

    duplicate_hash = file_hash in existing_hashes
    flags = []
    if not is_valid_video or not thumb_ok:
        flags.append("Unreadable or unsupported video stream")
    if gps_status == "OUTSIDE_GEOFENCE":
        flags.append(f"Submitted GPS is {gps_distance_m}m away (geofence: {geofence_radius_m}m)")
    if gps_status == "MISSING_GPS":
        flags.append("No GPS coordinates provided with video upload")
    if duplicate_hash:
        flags.append("Duplicate video SHA-256 hash detected across another ticket")

    needs_manual_review = len(flags) > 0

    return {
        "video_valid": is_valid_video and thumb_ok,
        "file_size_bytes": size_bytes,
        "sha256": file_hash,
        "duration_seconds": duration_sec,
        "frame_count": frame_count,
        "thumbnail_url": f"/uploads/{thumb_filename}" if thumb_ok else None,
        "gps_distance_m": gps_distance_m,
        "gps_status": gps_status,
        "geofence_radius_m": geofence_radius_m,
        "duplicate_hash_detected": duplicate_hash,
        "flags": flags,
        "manual_review_required": needs_manual_review,
        "integrity_disclaimer": (
            "Traceable, location-aware evidence validation: GPS metadata and timestamps "
            "do NOT completely prevent video editing or replay attacks. Server hashes, metadata checks, "
            "and human inspection serve as complementary safeguards."
        ),
    }
