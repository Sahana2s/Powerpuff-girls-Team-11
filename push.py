import asyncio
import logging
import os

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

try:
    from backend.clerk_auth import require_user
except ModuleNotFoundError:
    from clerk_auth import require_user

PUSH_BASE_URL = "https://integrations.emergentagent.com"
router = APIRouter(prefix="/api")
_client: httpx.AsyncClient | None = None
logger = logging.getLogger(__name__)


def _relay() -> httpx.AsyncClient:
    global _client
    if _client is None:
        _client = httpx.AsyncClient(base_url=PUSH_BASE_URL, timeout=10.0)
    return _client


def _headers() -> dict:
    return {"X-Push-Key": os.environ.get("EMERGENT_PUSH_KEY", "placeholder")}


class RegisterPushBody(BaseModel):
    platform: str
    device_token: str


@router.post("/register-push", status_code=201)
async def register_push(body: RegisterPushBody, user: dict = Depends(require_user)):
    response = await _relay().post("/api/v1/push/users/register", json={"user_id": user["user_id"], **body.model_dump()}, headers=_headers())
    if response.status_code == 401:
        raise HTTPException(500, "Push is not set up yet")
    if response.status_code >= 500:
        raise HTTPException(502, "Push provider unavailable")
    response.raise_for_status()
    return {"status": "registered"}


async def send_push(recipients: list[str], data: dict, idempotency_key: str | None = None, _attempt: int = 0) -> None:
    if not recipients:
        return
    if len(recipients) > 100:
        raise ValueError("max 100 recipients per call")
    if "title" not in data or "message" not in data:
        raise ValueError("data must include title and message")
    payload: dict = {"recipients": recipients, "data": data}
    if idempotency_key:
        payload["$idempotency_key"] = idempotency_key
    response = await _relay().post("/api/v1/push/trigger", json=payload, headers=_headers())
    if response.status_code == 401:
        raise HTTPException(500, "Push is not set up yet")
    is_json = response.headers.get("content-type", "").startswith("application/json")
    code = response.json().get("code", "") if is_json else ""
    if code == "idempotency_key_in_progress" and idempotency_key and _attempt < 3:
        await asyncio.sleep(3)
        return await send_push(recipients, data, idempotency_key, _attempt + 1)
    if code in ("insufficient_credits", "integration_disabled", "daily_limit_reached"):
        logger.warning("Push paused: %s", code)
        return
    if response.status_code >= 500:
        raise HTTPException(502, "Push provider unavailable")
    response.raise_for_status()