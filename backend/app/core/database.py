import json
import math
from pathlib import Path
from typing import Any, Dict, List
import mongomock
from pymongo import MongoClient, GEOSPHERE

from app.core.config import settings

COLLECTIONS = [
    "users",
    "departments",
    "contractors",
    "complaints",
    "master_tickets",
    "duplicate_reports",
    "recurrence_history",
    "evidence_records",
    "community_verifications",
    "disputes",
    "escalations",
    "notifications",
    "audit_logs",
]

_client = None
_db = None
_using_mock = False
_snapshot_path: Path = settings.DATA_DIR / "db_snapshot.json"


def haversine_meters(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def init_db(force_mock: bool = False):
    global _client, _db, _using_mock
    if not force_mock and settings.MONGO_URI:
        try:
            client = MongoClient(settings.MONGO_URI, serverSelectionTimeoutMS=2500)
            client.admin.command("ping")
            _client = client
            _db = client[settings.MONGO_DB_NAME]
            _using_mock = False
            _ensure_indexes(_db)
            return _db
        except Exception:
            pass

    _client = mongomock.MongoClient()
    _db = _client[settings.MONGO_DB_NAME]
    _using_mock = True
    _ensure_indexes(_db)
    load_snapshot()
    return _db


def _ensure_indexes(db):
    try:
        db.complaints.create_index([("location", GEOSPHERE)])
        db.master_tickets.create_index([("location", GEOSPHERE)])
    except Exception:
        pass
    db.users.create_index("email", unique=True)
    db.complaints.create_index("id", unique=True)


def get_db():
    global _db
    if _db is None:
        init_db()
    return _db


def is_mock_mode() -> bool:
    return _using_mock


def save_snapshot():
    """Persist mongomock collections to disk so state survives server restarts."""
    if not _using_mock or _db is None:
        return
    payload: Dict[str, List[Dict[str, Any]]] = {}
    for col in COLLECTIONS:
        docs = []
        for d in _db[col].find({}):
            clean = dict(d)
            clean.pop("_id", None)
            docs.append(clean)
        payload[col] = docs
    _snapshot_path.write_text(json.dumps(payload, indent=2, default=str), encoding="utf-8")


def load_snapshot():
    if not _using_mock or _db is None or not _snapshot_path.exists():
        return
    try:
        raw = json.loads(_snapshot_path.read_text(encoding="utf-8"))
        for col, docs in raw.items():
            if col in COLLECTIONS and docs:
                _db[col].delete_many({})
                _db[col].insert_many(docs)
    except Exception:
        pass


def geo_near_complaints(lat: float, lng: float, max_distance_m: float, extra_filter: dict | None = None) -> List[dict]:
    """Query nearby complaints using MongoDB 2dsphere $nearSphere when available, or haversine on mock."""
    db = get_db()
    flt = dict(extra_filter or {})
    if not _using_mock:
        flt["location"] = {
            "$nearSphere": {
                "$geometry": {"type": "Point", "coordinates": [lng, lat]},
                "$maxDistance": max_distance_m,
            }
        }
        results = []
        for doc in db.complaints.find(flt):
            doc.pop("_id", None)
            coords = doc.get("location", {}).get("coordinates", [0, 0])
            doc["_distance_m"] = round(haversine_meters(lat, lng, coords[1], coords[0]), 1)
            results.append(doc)
        return results

    results = []
    for doc in db.complaints.find(flt):
        doc.pop("_id", None)
        coords = doc.get("location", {}).get("coordinates", [0, 0])
        dist = haversine_meters(lat, lng, coords[1], coords[0])
        if dist <= max_distance_m:
            doc["_distance_m"] = round(dist, 1)
            results.append(doc)
    results.sort(key=lambda x: x["_distance_m"])
    return results
