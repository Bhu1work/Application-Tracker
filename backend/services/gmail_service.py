import base64
import logging
import os
import time
from typing import Any, Optional

from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request
from googleapiclient.discovery import build

from models import OAuthCredential
from sqlalchemy.orm import Session
from utils.helpers import decrypt_str, encrypt_str

logger = logging.getLogger(__name__)

SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"]
BATCH_PAUSE_SEC = 0.12


def build_credentials(db: Session) -> Optional[Credentials]:
    row = db.query(OAuthCredential).first()
    if not row:
        return None
    access = decrypt_str(row.access_token_encrypted)
    refresh = decrypt_str(row.refresh_token_encrypted) if row.refresh_token_encrypted else None
    expiry = row.expires_at.replace(tzinfo=None) if row.expires_at else None
    creds = Credentials(
        token=access,
        refresh_token=refresh,
        token_uri="https://oauth2.googleapis.com/token",
        client_id=os.getenv("GOOGLE_CLIENT_ID"),
        client_secret=os.getenv("GOOGLE_CLIENT_SECRET"),
        scopes=SCOPES,
        expiry=expiry,
    )
    if creds.expired and creds.refresh_token:
        creds.refresh(Request())
        row.access_token_encrypted = encrypt_str(creds.token or "")
        row.expires_at = creds.expiry
        db.commit()
    return creds


def gmail_service_from_db(db: Session):
    creds = build_credentials(db)
    if not creds:
        return None
    return build("gmail", "v1", credentials=creds, cache_discovery=False)


def get_profile_email(db: Session) -> Optional[str]:
    row = db.query(OAuthCredential).first()
    return row.email if row else None


def build_gmail_query(sender_domains: list[str], sender_emails: list[str], subject_keywords: list[str]) -> str:
    from_parts = []
    for d in sender_domains:
        d = d.strip()
        if not d:
            continue
        from_parts.append(f"from:{d}")
    for e in sender_emails:
        e = e.strip()
        if e:
            from_parts.append(f"from:{e}")
    subj_parts = []
    for kw in subject_keywords:
        kw = kw.strip()
        if kw:
            safe = kw.replace('"', '\\"')
            subj_parts.append(f'"{safe}"')

    clauses = []
    if from_parts:
        clauses.append("(" + " OR ".join(from_parts[:40]) + ")")
    if subj_parts:
        clauses.append("(" + " OR ".join([f"subject:{s}" for s in subj_parts[:25]]) + ")")
    if not clauses:
        return "in:anywhere newer_than:365d"
    return "(" + " OR ".join(clauses) + ")"


def iter_matching_threads(
    db: Session,
    query: str,
    max_pages: Optional[int] = None,
    progress_cb: Optional[Any] = None,
) -> list[dict]:
    svc = gmail_service_from_db(db)
    if not svc:
        raise RuntimeError("Gmail not authenticated.")
    threads_out = []
    page_token = None
    pages = 0
    while True:
        resp = (
            svc.users()
            .threads()
            .list(userId="me", q=query, maxResults=50, pageToken=page_token)
            .execute()
        )
        batch = resp.get("threads") or []
        for t in batch:
            threads_out.append({"id": t["id"]})
        page_token = resp.get("nextPageToken")
        pages += 1
        if progress_cb:
            progress_cb(len(threads_out), page_token)
        time.sleep(BATCH_PAUSE_SEC)
        if not page_token:
            break
        if max_pages is not None and pages >= max_pages:
            break
    return threads_out


def fetch_thread_detail(db: Session, thread_id: str) -> Optional[dict]:
    svc = gmail_service_from_db(db)
    if not svc:
        return None
    thr = svc.users().threads().get(userId="me", id=thread_id, format="full").execute()
    return thr


def thread_to_parse_fields(thread: dict) -> dict:
    messages = thread.get("messages") or []
    if not messages:
        return {}
    msgs = sorted(messages, key=lambda m: int(m.get("internalDate", 0)))
    first = msgs[0]
    last = msgs[-1]
    headers = {h["name"].lower(): h["value"] for h in first.get("payload", {}).get("headers", [])}
    subject = headers.get("subject", "")
    sender = headers.get("from", "")

    def snippet_from_msg(m: dict) -> str:
        pay = m.get("payload", {})
        parts = pay.get("parts") or []
        texts = []

        def walk(p: dict):
            mime = p.get("mimeType", "")
            body = p.get("body") or {}
            data = body.get("data")
            if data and mime == "text/plain":
                try:
                    pad = "=" * (-len(data) % 4)
                    texts.append(base64.urlsafe_b64decode(data + pad).decode(errors="replace"))
                except Exception:
                    pass
            for sp in p.get("parts") or []:
                walk(sp)

        walk(pay)
        blob = "\n".join(texts)
        if not blob:
            blob = thread.get("snippet") or ""
        return (blob or "")[:8000]

    snippet = snippet_from_msg(last) or thread.get("snippet") or ""
    internal_date_ms = int(first.get("internalDate", 0))
    return {
        "thread_id": thread.get("id"),
        "sender": sender,
        "subject": subject,
        "snippet": snippet,
        "internal_date_ms": internal_date_ms,
        "last_message_internal_ms": int(last.get("internalDate", 0)),
    }
