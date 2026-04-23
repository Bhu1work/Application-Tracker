import logging
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db, SessionLocal
from models import OAuthCredential, Setting, SyncLog
from schemas import SyncLogOut, SyncStatusOut
from services import sync_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/sync", tags=["sync"])


def _session():
    return SessionLocal()


@router.post("/trigger")
def trigger_sync(background_tasks: BackgroundTasks, full: bool = False):
    db = _session()
    try:
        if not db.query(OAuthCredential).first():
            raise HTTPException(400, "Connect Gmail first.")

        def job():
            s = SessionLocal()
            try:
                sync_service.run_gmail_sync(s, full_historical=full)
            except Exception as e:
                logger.warning("Background sync failed: %s", e)
            finally:
                s.close()

        background_tasks.add_task(job)
        return {"started": True}
    finally:
        db.close()


@router.get("/status", response_model=SyncStatusOut)
def sync_status(db: Session = Depends(get_db)):
    last = db.query(SyncLog).order_by(SyncLog.id.desc()).first()
    running_row = (
        db.query(SyncLog).filter(SyncLog.sync_completed_at.is_(None)).order_by(SyncLog.id.desc()).first()
    )
    running = running_row is not None
    progress_src = running_row if running else last

    next_sync: Optional[datetime] = None
    raw_interval = (
        db.query(Setting).filter(Setting.key == "sync_interval_hours").first()
    )
    hours = 1
    if raw_interval and raw_interval.value and raw_interval.value.isdigit():
        hours = int(raw_interval.value)
    if last and last.sync_completed_at:
        next_sync = last.sync_completed_at + timedelta(hours=hours)

    err = last.errors if last and not last.success else None
    return SyncStatusOut(
        running=running,
        last_sync_started=progress_src.sync_started_at if progress_src else None,
        last_sync_completed=last.sync_completed_at if last else None,
        last_success=last.success if last else None,
        progress_message=progress_src.progress_message if running else None,
        emails_scanned=progress_src.emails_scanned if progress_src else None,
        new_applications=progress_src.new_applications if progress_src else None,
        status_updates=progress_src.status_updates if progress_src else None,
        next_scheduled_sync=next_sync,
        error=err,
    )


@router.get("/logs")
def sync_logs(db: Session = Depends(get_db), limit: int = 50):
    rows = db.query(SyncLog).order_by(SyncLog.id.desc()).limit(limit).all()
    return [SyncLogOut.model_validate(r) for r in rows]
