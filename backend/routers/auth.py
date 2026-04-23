import logging
import os
import secrets

import redis
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import RedirectResponse
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build
from sqlalchemy.orm import Session

from database import get_db
from models import OAuthCredential
from utils.helpers import encrypt_str

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth", tags=["auth"])

SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"]

_redis = redis.Redis.from_url(os.getenv("REDIS_URL", "redis://localhost:6379/0"), decode_responses=True)


def _client_config():
    cid = os.getenv("GOOGLE_CLIENT_ID", "")
    sec = os.getenv("GOOGLE_CLIENT_SECRET", "")
    if not cid or not sec:
        raise HTTPException(500, "Google OAuth is not configured (GOOGLE_CLIENT_ID / SECRET).")
    return {
        "web": {
            "client_id": cid,
            "client_secret": sec,
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
            "redirect_uris": [os.getenv("GOOGLE_REDIRECT_URI", "http://localhost:3000/api/auth/callback")],
        }
    }


def _make_flow() -> Flow:
    redirect = os.getenv("GOOGLE_REDIRECT_URI", "http://localhost:3000/api/auth/callback")
    flow = Flow.from_client_config(_client_config(), scopes=SCOPES)
    flow.redirect_uri = redirect
    return flow


@router.get("/google")
def start_google_auth():
    state = secrets.token_urlsafe(32)
    _redis.setex(f"oauthstate:{state}", 600, "1")
    flow = _make_flow()
    authorization_url, _ = flow.authorization_url(
        access_type="offline",
        include_granted_scopes="true",
        prompt="consent",
        state=state,
    )
    return RedirectResponse(authorization_url)


@router.get("/callback")
def oauth_callback(code: str, state: str, db: Session = Depends(get_db)):
    if not _redis.get(f"oauthstate:{state}"):
        raise HTTPException(400, "Invalid or expired OAuth state.")
    _redis.delete(f"oauthstate:{state}")

    flow = _make_flow()
    flow.fetch_token(code=code)
    creds: Credentials = flow.credentials

    db.query(OAuthCredential).delete()
    row = OAuthCredential(
        email=None,
        access_token_encrypted=encrypt_str(creds.token or ""),
        refresh_token_encrypted=(encrypt_str(creds.refresh_token) if creds.refresh_token else None),
        expires_at=creds.expiry,
    )
    db.add(row)
    db.commit()

    try:
        svc = build("oauth2", "v2", credentials=creds, cache_discovery=False)
        prof = svc.userinfo().get().execute()
        email = prof.get("email")
        if email:
            row.email = email
            db.commit()
    except Exception as e:
        logger.warning("Could not fetch profile email: %s", e)

    from services.scheduler_service import schedule_background_sync

    schedule_background_sync(delay_seconds=4.0, reason="post-oauth")

    base = os.getenv("APP_BASE_URL", "http://localhost:3000")
    return RedirectResponse(f"{base}/#/settings?connected=1")


@router.get("/status")
def auth_status(db: Session = Depends(get_db)):
    row = db.query(OAuthCredential).first()
    return {"authenticated": bool(row), "email": row.email if row else None}
