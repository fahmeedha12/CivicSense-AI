# CivicSense AI — From Complaint Closure to Verified Resolution

> *"We don't just monitor complaint closures. We restore trust in the entire resolution system."*

## Consistent Technology Stack
*(Aligned 1:1 with the 20-slide National Hackathon Pitch Deck)*

| Layer | Technology |
|---|---|
| **Frontend** | React + Vite |
| **Styling** | Tailwind CSS |
| **Backend** | Python FastAPI |
| **Database** | MongoDB (`pymongo` + `mongomock` persistent fallback) |
| **Geospatial** | MongoDB `2dsphere` (`$nearSphere` / Haversine fallback) |
| **NLP & Risk** | Python + `scikit-learn` (TF-IDF + LogisticRegression + Cosine Similarity) |
| **Computer Vision** | OpenCV (`cv2`) + NumPy (SSIM, ORB alignment, diff heatmaps, video thumbnails) |
| **Maps & Charts** | Leaflet + OpenStreetMap · Recharts |
| **Authentication** | JWT (`PyJWT`) + bcrypt password hashing + Role-Based Access Control (RBAC) |

---

## Core Innovations Implemented
1. **AI Severity & Public Safety Scoring**: Distinguishes `model_confidence` from `risk_severity` (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`). Potential critical hazards (e.g., flooded road + suspected electrical leak) flag mandatory human safety review and never claim an electrical leak is confirmed from text/photos alone.
2. **Smart Spatial Deduplication & Recurrence Engine**: 3-layer matching (MongoDB `2dsphere` radius + TF-IDF cosine similarity + category/time window) merges duplicates into Master Tickets while preserving all individual citizen submissions.
3. **OpenCV Visual Evidence Audit & Geo-Fenced Video Proofs**: Supports before/after photo comparison (SSIM + ORB alignment + difference heatmap) and repair video validation (server upload timestamp, SHA-256 hash, OpenCV thumbnail extraction, configurable geofence check). Includes explicit engineering disclaimers that GPS/timestamps do not prevent all video tampering.
4. **Citizen & Community Micro-Verification + Escalation Centre**: Requires citizen confirmation or community micro-verification with duplicate-vote blocking, conflict detection, privacy masking, and automatic escalation on disputes.

---

## Quick Start (Local Development)

### 1. Backend (FastAPI)
```powershell
cd C:\Users\fahme\.gemini\antigravity\scratch\civicsense-ai\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```
- API Docs: `http://127.0.0.1:8000/docs`
- Health Check: `http://127.0.0.1:8000/api/health`
- Run Backend Tests: `.\.venv\Scripts\python.exe -m pytest -v`

### 2. Frontend (React + Vite)
```powershell
cd C:\Users\fahme\.gemini\antigravity\scratch\civicsense-ai\frontend
npm run dev
```
- Open App: `http://localhost:5173`
- Build & Smoke Test: `npm run build && npm test`

---

## Demo Accounts (Seeded `DEMO DATA` — 32 Complaints)
| Role | Email | Password |
|---|---|---|
| **Citizen** | `citizen@civicsense.ai` | `Demo@1234` |
| **Municipal Officer** | `officer@civicsense.ai` | `Demo@1234` |
| **Super Admin** | `admin@civicsense.ai` | `Demo@1234` |

---

## Core Team
- **M. Fahmeedha**
- **S. Mathan Raj**
- **R. Thanush**
- **V. Sabeetha**
