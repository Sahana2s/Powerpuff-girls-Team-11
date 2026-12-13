import asyncio
import logging
import os
import uuid
from contextlib import suppress
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import Response
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from pymongo import ASCENDING, DESCENDING, IndexModel
from starlette.concurrency import run_in_threadpool
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]
app = FastAPI()
api_router = APIRouter(prefix="/api")
logger = logging.getLogger(__name__)

try:
    from backend.clerk_auth import clerk_router, require_user
    from backend.push import router as push_router, send_push
    from backend.storage import APP_NAME, get_object, put_object
except ModuleNotFoundError:
    from clerk_auth import clerk_router, require_user
    from push import router as push_router, send_push
    from storage import APP_NAME, get_object, put_object

INDEXES: dict[str, list[IndexModel]] = {
    "users": [IndexModel([("user_id", ASCENDING), ("env", ASCENDING)], unique=True, name="user_env")],
    "citizens": [IndexModel([("phone_number", ASCENDING)], unique=True, name="phone_unique"), IndexModel([("is_active", ASCENDING)], name="active")],
    "alerts": [IndexModel([("created_at", DESCENDING)], name="created_desc")],
    "files": [IndexModel([("storage_path", ASCENDING)], unique=True, name="storage_path_unique")],
}
ENV = "live" if os.environ.get("CLERK_PUBLISHABLE_KEY", "").startswith("pk_live_") else "preview"


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s): %s", collection, exc)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def normalize_phone(phone: str) -> str:
    cleaned = "".join(ch for ch in phone.strip() if ch.isdigit() or ch == "+")
    if cleaned.startswith("98") or cleaned.startswith("97"):
        cleaned = "+977" + cleaned
    if not cleaned.startswith("+977") or len(cleaned) < 13:
        raise HTTPException(422, "कृपया वैध नेपाली मोबाइल नम्बर लेख्नुहोस्")
    return cleaned


def _admin_phones() -> set[str]:
    return {normalize for normalize in (p.strip() for p in os.environ.get("ADMIN_PHONE", "").split(",")) if normalize}


def clerk_phone(user_id: str) -> str | None:
    if not os.environ.get("CLERK_SECRET_KEY"):
        return None
    import requests

    response = requests.get(f"https://api.clerk.com/v1/users/{user_id}", timeout=10, headers={"Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}", "User-Agent": "emergent-sarkari-sandesh"})
    response.raise_for_status()
    for item in response.json().get("phone_numbers", []):
        if (item.get("verification") or {}).get("status") == "verified":
            return item.get("phone_number")
    return None


async def current_member(user: dict = Depends(require_user)) -> dict:
    user_id = user["user_id"]
    member = await db.users.find_one({"user_id": user_id, "env": {"$in": [ENV, None]}}, {"_id": 0})
    if member is None:
        role = "member"
        if _admin_phones():
            phone = await run_in_threadpool(clerk_phone, user_id)
            if phone in _admin_phones():
                role = "admin"
        member = {"user_id": user_id, "role": role, "env": ENV, "created_at": now_iso()}
        await db.users.update_one({"user_id": user_id, "env": ENV}, {"$setOnInsert": dict(member)}, upsert=True)
        member = await db.users.find_one({"user_id": user_id, "env": ENV}, {"_id": 0}) or member
    return member


async def require_admin(member: dict = Depends(current_member)) -> dict:
    if member.get("role") != "admin":
        raise HTTPException(403, "यो सुविधा सरकारी कर्मचारीका लागि मात्र हो")
    return member


class CitizenCreate(BaseModel):
    phone_number: str
    name: str = "नागरिक"


class AlertResponse(BaseModel):
    id: str
    title: str
    message: str
    urgency: str
    audio_path: str
    created_at: str
    push_status: str
    phone_delivery_status: str
    recipient_count: int


@app.get("/health", include_in_schema=False)
@app.head("/health", include_in_schema=False)
async def health():
    return {"status": "ok"}


@api_router.get("/me")
async def me(member: dict = Depends(current_member)):
    return {"user_id": member["user_id"], "role": member["role"], "env": ENV}


@api_router.post("/sync-citizen")
async def sync_citizen(member: dict = Depends(current_member)):
    phone = await run_in_threadpool(clerk_phone, member["user_id"])
    linked = False
    if phone:
        result = await db.citizens.update_one({"phone_number": phone, "is_active": True}, {"$set": {"user_id": member["user_id"], "last_seen_at": now_iso()}})
        linked = result.matched_count > 0
    return {"linked": linked}


@api_router.get("/alerts", response_model=list[AlertResponse])
async def list_alerts(limit: int = Query(30, ge=1, le=100), member: dict = Depends(current_member)):
    query = {} if member.get("role") == "admin" else {"recipient_user_ids": member["user_id"]}
    rows = await db.alerts.find(query, {"_id": 0}).sort("created_at", -1).limit(limit).to_list(limit)
    return [AlertResponse(**row) for row in rows]


@api_router.get("/alerts/history", response_model=list[AlertResponse])
async def alert_history(limit: int = Query(50, ge=1, le=200), _: dict = Depends(require_admin)):
    rows = await db.alerts.find({}, {"_id": 0}).sort("created_at", -1).limit(limit).to_list(limit)
    return [AlertResponse(**row) for row in rows]


@api_router.get("/metrics")
async def metrics(_: dict = Depends(require_admin)):
    total = await db.alerts.count_documents({})
    citizens = await db.citizens.count_documents({"is_active": True})
    linked = await db.citizens.count_documents({"is_active": True, "user_id": {"$exists": True}})
    return {"total_alerts": total, "citizens": citizens, "app_ready": linked}


@api_router.get("/citizens")
async def list_citizens(_: dict = Depends(require_admin)):
    return await db.citizens.find({"is_active": True}, {"_id": 0}).sort("created_at", -1).to_list(1000)


@api_router.post("/citizens", status_code=201)
async def add_citizen(body: CitizenCreate, _: dict = Depends(require_admin)):
    phone = normalize_phone(body.phone_number)
    record = {"id": str(uuid.uuid4()), "phone_number": phone, "name": body.name.strip() or "नागरिक", "is_active": True, "created_at": now_iso()}
    try:
        await db.citizens.insert_one(dict(record))
    except Exception as exc:
        if "duplicate" in str(exc).lower():
            raise HTTPException(409, "यो नम्बर पहिले नै दर्ता छ") from exc
        raise
    return record


@api_router.delete("/citizens/{citizen_id}")
async def remove_citizen(citizen_id: str, _: dict = Depends(require_admin)):
    result = await db.citizens.update_one({"id": citizen_id, "is_active": True}, {"$set": {"is_active": False, "removed_at": now_iso()}})
    if result.matched_count == 0:
        raise HTTPException(404, "नम्बर भेटिएन")
    return {"status": "removed"}


@api_router.post("/alerts", response_model=AlertResponse, status_code=201)
async def create_alert(
    title: str = Form(...),
    message: str = Form(...),
    urgency: str = Form("high"),
    audio: UploadFile = File(...),
    member: dict = Depends(require_admin),
):
    if urgency not in {"critical", "high", "normal"}:
        raise HTTPException(422, "अमान्य प्राथमिकता")
    if not title.strip() or not message.strip():
        raise HTTPException(422, "शीर्षक र सन्देश आवश्यक छ")
    data = await audio.read()
    if len(data) > 20 * 1024 * 1024:
        raise HTTPException(413, "अडियो फाइल २० MB भन्दा सानो हुनुपर्छ")
    ext = (audio.filename or "alert.wav").rsplit(".", 1)[-1].lower()
    mime_types = {"wav": "audio/wav", "mp3": "audio/mpeg", "m4a": "audio/mp4", "aac": "audio/aac", "ogg": "audio/ogg"}
    if ext not in mime_types:
        raise HTTPException(415, "WAV, MP3, M4A, AAC वा OGG अडियो मात्र")
    alert_id = str(uuid.uuid4())
    path = f"{APP_NAME}/alerts/{alert_id}.{ext}"
    try:
        result = await run_in_threadpool(put_object, path, data, mime_types[ext])
    except Exception as exc:
        logger.exception("audio upload failed")
        raise HTTPException(503, "अडियो सुरक्षित गर्न सकिएन") from exc
    recipients = await db.citizens.find({"is_active": True, "user_id": {"$exists": True}}, {"_id": 0, "user_id": 1}).to_list(10000)
    user_ids = [row["user_id"] for row in recipients]
    record = {"id": alert_id, "title": title.strip(), "message": message.strip(), "urgency": urgency, "audio_path": result["path"], "created_at": now_iso(), "created_by": member["user_id"], "recipient_user_ids": user_ids, "recipient_count": len(user_ids), "push_status": "pending", "phone_delivery_status": "not_configured"}
    await db.alerts.insert_one(dict(record))
    await db.files.insert_one({"id": str(uuid.uuid4()), "owner_id": member["user_id"], "alert_id": alert_id, "storage_path": result["path"], "content_type": mime_types[ext], "size": len(data), "created_at": now_iso()})
    push_status = "no_registered_app_users"
    if user_ids:
        try:
            for start in range(0, len(user_ids), 100):
                await send_push(user_ids[start : start + 100], {"title": record["title"], "message": record["message"], "subtext": "सरकारी आपतकालीन सूचना", "action_url": "/", "alert_id": alert_id}, f"alert-{alert_id}-{start}")
            push_status = "sent"
        except Exception as exc:
            logger.warning("push failed (non-blocking): %s", exc)
            push_status = "failed"
    await db.alerts.update_one({"id": alert_id}, {"$set": {"push_status": push_status}})
    record["push_status"] = push_status
    return AlertResponse(**record)


@api_router.get("/files/{path:path}")
async def download_file(path: str, _: dict = Depends(current_member)):
    record = await db.files.find_one({"storage_path": path}, {"_id": 0})
    if not record:
        raise HTTPException(404, "फाइल भेटिएन")
    try:
        data, content_type = await run_in_threadpool(get_object, path)
    except Exception as exc:
        raise HTTPException(404, "अडियो उपलब्ध छैन") from exc
    return Response(content=data, media_type=record.get("content_type", content_type))


app.include_router(clerk_router)
app.include_router(push_router)
app.include_router(api_router)
app.add_middleware(CORSMiddleware, allow_credentials=True, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


@app.on_event("startup")
async def start_index_build():
    app.state.index_task = asyncio.create_task(ensure_indexes())


@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()