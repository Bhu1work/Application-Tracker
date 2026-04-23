import csv
import io
import json
import os
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import Application, OAuthCredential, Setting
from schemas import SettingsOut
from services.scheduler_service import reschedule_sync_hours
from services.sync_service import get_merged_sender_domains, get_merged_subject_keywords

router = APIRouter(prefix="/api/settings", tags=["settings"])


class SettingsBody(BaseModel):
    sync_interval_hours: Optional[int] = None
    sender_domains: Optional[list[str]] = None
    subject_keywords: Optional[list[str]] = None
    llm_enabled: Optional[bool] = None
    ollama_model: Optional[str] = None
    user_profile_summary: Optional[str] = None


def _get(db: Session, key: str) -> Optional[str]:
    r = db.query(Setting).filter(Setting.key == key).first()
    return r.value if r else None


def _set(db: Session, key: str, value: str):
    r = db.query(Setting).filter(Setting.key == key).first()
    if not r:
        db.add(Setting(key=key, value=value))
    else:
        r.value = value
    db.commit()


@router.get("", response_model=SettingsOut)
def get_settings(db: Session = Depends(get_db)):
    sync_h = _get(db, "sync_interval_hours")
    hours = int(sync_h) if sync_h and sync_h.isdigit() else int(os.getenv("SYNC_INTERVAL_HOURS", "1"))
    llm = (_get(db, "llm_enabled") or os.getenv("LLM_ENABLED", "true")).lower() in ("1", "true", "yes")
    model = _get(db, "ollama_model") or os.getenv("OLLAMA_MODEL", "phi3")
    last_sync = _get(db, "last_sync_completed_at")
    total_scanned = int(_get(db, "total_emails_scanned") or "0")
    oauth = db.query(OAuthCredential).first()
    profile = _get(db, "user_profile_summary")

    next_sync = None
    if last_sync:
        try:
            ls = datetime.fromisoformat(last_sync.replace("Z", "+00:00"))
            next_sync = ls + timedelta(hours=hours)
        except ValueError:
            pass

    return SettingsOut(
        sync_interval_hours=hours,
        sender_domains=get_merged_sender_domains(db),
        subject_keywords=get_merged_subject_keywords(db),
        llm_enabled=llm,
        ollama_model=model,
        last_sync_at=datetime.fromisoformat(last_sync.replace("Z", "+00:00")) if last_sync else None,
        next_sync_at=next_sync,
        total_emails_scanned=total_scanned,
        gmail_connected=bool(oauth),
        gmail_email=oauth.email if oauth else None,
        user_profile_summary=profile,
    )


@router.patch("", response_model=SettingsOut)
def patch_settings(body: SettingsBody, db: Session = Depends(get_db)):
    if body.sync_interval_hours is not None:
        if body.sync_interval_hours not in (1, 2, 6, 24):
            raise HTTPException(400, "sync_interval_hours must be 1, 2, 6, or 24")
        _set(db, "sync_interval_hours", str(body.sync_interval_hours))
        reschedule_sync_hours(body.sync_interval_hours)
    if body.sender_domains is not None:
        _set(db, "sender_domains", json.dumps(body.sender_domains))
    if body.subject_keywords is not None:
        _set(db, "subject_keywords", json.dumps(body.subject_keywords))
    if body.llm_enabled is not None:
        _set(db, "llm_enabled", "true" if body.llm_enabled else "false")
        os.environ["LLM_ENABLED"] = "true" if body.llm_enabled else "false"
    if body.ollama_model is not None:
        _set(db, "ollama_model", body.ollama_model)
        os.environ["OLLAMA_MODEL"] = body.ollama_model
    if body.user_profile_summary is not None:
        _set(db, "user_profile_summary", body.user_profile_summary)
    return get_settings(db)


@router.get("/export.csv")
def export_csv(db: Session = Depends(get_db)):
    rows = db.query(Application).order_by(Application.id.asc()).all()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(
        [
            "id",
            "thread_id",
            "company_name",
            "job_title",
            "status",
            "application_date",
            "source",
            "location",
            "work_type",
            "employment_type",
            "notes",
            "llm_parsed",
            "archived",
        ]
    )
    for r in rows:
        w.writerow(
            [
                r.id,
                r.thread_id,
                r.company_name,
                r.job_title,
                r.status,
                r.application_date.isoformat() if r.application_date else "",
                r.source,
                r.location,
                r.work_type,
                r.employment_type,
                r.notes,
                r.llm_parsed,
                r.archived,
            ]
        )
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="applications.csv"'},
    )
