import logging
import os
from datetime import datetime

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger

from database import SessionLocal

logger = logging.getLogger(__name__)

_scheduler: BackgroundScheduler | None = None


def _sync_job():
    from services.sync_service import run_gmail_sync

    db = SessionLocal()
    try:
        run_gmail_sync(db, full_historical=False)
    except Exception as e:
        logger.warning("Scheduled sync failed: %s", e)
    finally:
        db.close()


def _digest_job():
    """Daily digest placeholder — Gmail scope is readonly; insight is surfaced in the UI."""
    db = SessionLocal()
    try:
        from models import Setting

        row = db.query(Setting).filter(Setting.key == "daily_digest_last_run").first()
        if not row:
            row = Setting(key="daily_digest_last_run", value=datetime.utcnow().isoformat())
            db.add(row)
        else:
            row.value = datetime.utcnow().isoformat()
        db.commit()
    finally:
        db.close()


def start_scheduler():
    global _scheduler
    if _scheduler and _scheduler.running:
        return
    hours = int(os.getenv("SYNC_INTERVAL_HOURS", "1"))
    if hours not in (1, 2, 6, 24):
        hours = 1
    _scheduler = BackgroundScheduler()
    _scheduler.add_job(_sync_job, IntervalTrigger(hours=hours), id="gmail_sync", replace_existing=True)
    _scheduler.add_job(_digest_job, IntervalTrigger(hours=24), id="daily_digest", replace_existing=True)
    _scheduler.start()
    logger.info("Scheduler started: sync every %sh", hours)


def shutdown_scheduler():
    global _scheduler
    if _scheduler:
        _scheduler.shutdown(wait=False)
        _scheduler = None


def reschedule_sync_hours(hours: int):
    global _scheduler
    if not _scheduler:
        start_scheduler()
        return
    try:
        _scheduler.reschedule_job("gmail_sync", trigger=IntervalTrigger(hours=hours))
    except Exception:
        logger.exception("Failed to reschedule sync")
