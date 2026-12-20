from typing import List, Optional
from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: Optional[str] = Field(default=None, max_length=160)
    mobile: Optional[str] = Field(default=None, max_length=24)
    password: str = Field(..., min_length=6, max_length=128)
    confirm_password: Optional[str] = Field(default=None, min_length=6, max_length=128)
    role: str = Field(default="citizen", pattern="^(citizen|officer|admin)$")
    preferred_language: str = Field(default="en", pattern="^(en|ta|hi)$")
    department: Optional[str] = None
    ward: Optional[str] = "Ward 14"
    location_text: Optional[str] = None


class LoginRequest(BaseModel):
    email: Optional[str] = None
    identifier: Optional[str] = None
    password: str = Field(..., min_length=1)


class ForgotPasswordRequest(BaseModel):
    identifier: str = Field(..., min_length=3, max_length=160)


class ProfileUpdateRequest(BaseModel):
    preferred_language: Optional[str] = Field(default=None, pattern="^(en|ta|hi)$")
    location_text: Optional[str] = Field(default=None, max_length=160)


class AnalyzeComplaintRequest(BaseModel):
    description: str = Field(..., min_length=4, max_length=2000)
    lat: float = Field(default=13.0827, ge=-90, le=90)
    lng: float = Field(default=80.2707, ge=-180, le=180)
    location_context: Optional[str] = "urban_street"
    has_photo: bool = False
    has_video: bool = False
    recurrence_count: int = Field(default=0, ge=0)


class DuplicateCheckRequest(BaseModel):
    description: str = Field(..., min_length=3, max_length=2000)
    category: Optional[str] = None
    lat: float = Field(..., ge=-90, le=90)
    lng: float = Field(..., ge=-180, le=180)
    radius_meters: int = Field(default=150, ge=20, le=2000)


class CreateComplaintRequest(BaseModel):
    title: Optional[str] = Field(default=None, max_length=180)
    description: str = Field(..., min_length=5, max_length=2000)
    category: Optional[str] = Field(default=None, max_length=120)
    lat: float = Field(..., ge=-90, le=90)
    lng: float = Field(..., ge=-180, le=180)
    address: Optional[str] = "Ward 14 · Civic Zone"
    ward: Optional[str] = "Ward 14"
    location_context: Optional[str] = "urban_street"
    preferred_language: str = Field(default="en", pattern="^(en|ta|hi)$")
    input_mode: str = Field(default="text", pattern="^(text|voice_simulated|photo|video)$")
    before_image_urls: List[str] = Field(default_factory=list)
    before_image_url: Optional[str] = None
    voice_transcript_note: Optional[str] = None
    auto_merge: bool = True


class StatusUpdateRequest(BaseModel):
    status: str = Field(
        ...,
        pattern="^(SUBMITTED|AI_ANALYSED|ASSIGNED|IN_PROGRESS|EVIDENCE_SUBMITTED|MANUAL_REVIEW|PENDING_CITIZEN_VERIFICATION|CITIZEN_VERIFIED|DISPUTED|ESCALATED|REOPENED|REJECTED)$",
    )
    note: Optional[str] = Field(default="", max_length=600)
    officer_id: Optional[str] = None
    contractor_id: Optional[str] = None


class ReclassifyRequest(BaseModel):
    category: str = Field(..., min_length=2, max_length=120)
    department: str = Field(..., min_length=2, max_length=120)
    severity: str = Field(..., pattern="^(CRITICAL|HIGH|MEDIUM|LOW)$")
    reason: str = Field(..., min_length=3, max_length=400)


class VerifyResolutionRequest(BaseModel):
    complaint_id: str
    before_image_path: Optional[str] = None
    after_image_path: Optional[str] = None
    evidence_lat: Optional[float] = None
    evidence_lng: Optional[float] = None


class CitizenVerifyRequest(BaseModel):
    explanation: Optional[str] = Field(default="Confirmed resolved on site.", max_length=600)


class CitizenDisputeRequest(BaseModel):
    explanation: str = Field(..., min_length=4, max_length=800)
    dispute_image_url: Optional[str] = None


class CommunityVoteRequest(BaseModel):
    complaint_id: str
    vote: str = Field(..., pattern="^(FIXED|NOT_FIXED|CANNOT_VERIFY)$")
    lat: float = Field(..., ge=-90, le=90)
    lng: float = Field(..., ge=-180, le=180)
    comment: Optional[str] = Field(default="", max_length=400)
    photo_url: Optional[str] = None


class ReviewDecisionRequest(BaseModel):
    complaint_id: str
    decision: str = Field(..., pattern="^(APPROVE_TO_CITIZEN|RETURN_FOR_REWORK|ESCALATE_TO_SENIOR)$")
    reason: str = Field(..., min_length=4, max_length=600)
