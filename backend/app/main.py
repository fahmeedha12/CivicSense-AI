from collections import defaultdict
from contextlib import asynccontextmanager
import time
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.database import init_db, is_mock_mode
from app.routes import auth_routes, community_admin_routes, complaint_routes, evidence_routes
from app.services.seed_data import seed_demo_data


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    seed_demo_data()
    yield


app = FastAPI(
    title="CivicSense AI API",
    description="From Complaint Closure to Verified Resolution — FastAPI Backend",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Lightweight in-memory rate limiter (120 req/min per IP)
_rate_buckets: dict[str, list[float]] = defaultdict(list)


@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next):
    if settings.ENV != "test":
        ip = request.client.host if request.client else "local"
        now = time.time()
        bucket = [t for t in _rate_buckets[ip] if now - t < 60.0]
        if len(bucket) >= 240:
            return JSONResponse(status_code=429, content={"detail": "Rate limit exceeded. Please wait a moment."})
        bucket.append(now)
        _rate_buckets[ip] = bucket
    return await call_next(request)


app.mount("/uploads", StaticFiles(directory=str(settings.UPLOAD_DIR)), name="uploads")

app.include_router(auth_routes.router)
app.include_router(complaint_routes.router)
app.include_router(evidence_routes.router)
app.include_router(community_admin_routes.router)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "database_mode": "mongomock_persistent" if is_mock_mode() else "mongodb_atlas_or_local",
    }
