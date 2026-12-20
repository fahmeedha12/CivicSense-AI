import re
import uuid
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.database import get_db, save_snapshot
from app.core.security import create_access_token, get_current_user, hash_password, verify_password
from app.models.schemas import ForgotPasswordRequest, LoginRequest, ProfileUpdateRequest, RegisterRequest

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest):
    db = get_db()
    if payload.confirm_password is not None and payload.password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Password and Confirm Password do not match.")

    email_clean = (payload.email or "").strip().lower()
    mobile_clean = re.sub(r"\s+", "", (payload.mobile or "").strip())
    if not email_clean and not mobile_clean:
        raise HTTPException(status_code=400, detail="Provide either an email address or a mobile number.")

    if email_clean and db.users.find_one({"email": email_clean}):
        raise HTTPException(status_code=400, detail="An account with this email already exists.")
    if mobile_clean and db.users.find_one({"mobile": mobile_clean}):
        raise HTTPException(status_code=400, detail="An account with this mobile number already exists.")

    # Ensure unique index compatibility if registered via mobile only
    stored_email = email_clean or f"{mobile_clean}@mobile.civicsense.local"

    user_id = f"USR-{uuid.uuid4().hex[:8].upper()}"
    user_doc = {
        "id": user_id,
        "name": payload.name.strip(),
        "email": stored_email,
        "mobile": mobile_clean or None,
        "password_hash": hash_password(payload.password),
        "role": payload.role,
        "preferred_language": payload.preferred_language,
        "location_text": payload.location_text or "",
        "department": payload.department or ("Roads" if payload.role == "officer" else None),
        "ward": payload.ward or "Ward 14",
        "is_demo": False,
    }
    db.users.insert_one(user_doc)
    save_snapshot()

    token = create_access_token({"sub": user_id, "role": payload.role})
    safe_user = {k: v for k, v in user_doc.items() if k not in ("_id", "password_hash")}
    return {"access_token": token, "token_type": "bearer", "user": safe_user}


@router.post("/login")
def login(payload: LoginRequest):
    db = get_db()
    ident = (payload.identifier or payload.email or "").strip().lower()
    if not ident:
        raise HTTPException(status_code=400, detail="Email or mobile number is required.")

    user = db.users.find_one({"$or": [{"email": ident}, {"mobile": ident}]})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials.")

    token = create_access_token({"sub": user["id"], "role": user["role"]})
    safe_user = {k: v for k, v in user.items() if k not in ("_id", "password_hash")}
    return {"access_token": token, "token_type": "bearer", "user": safe_user}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest):
    # Prototype password reset acknowledgement without exposing whether account exists
    return {
        "status": "accepted",
        "message": "If an account matches this email or mobile number, a password reset link/OTP has been queued (prototype simulation).",
    }


@router.patch("/profile")
def update_profile(payload: ProfileUpdateRequest, current_user: dict = Depends(get_current_user)):
    db = get_db()
    updates = {}
    if payload.preferred_language:
        updates["preferred_language"] = payload.preferred_language
    if payload.location_text is not None:
        updates["location_text"] = payload.location_text
    if updates:
        db.users.update_one({"id": current_user["id"]}, {"$set": updates})
        save_snapshot()
    updated = db.users.find_one({"id": current_user["id"]})
    updated.pop("_id", None)
    updated.pop("password_hash", None)
    return {"user": updated}


@router.get("/me")
def me(current_user: dict = Depends(get_current_user)):
    return {"user": current_user}
