import logging
import os
import threading
from datetime import datetime

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger

from database import SessionLocal

logger = logging.getLogger(__name__)

_scheduler: BackgroundScheduler | None = None


def _sync_interval_hours_from_db() -> int:
    """Prefer Settings UI value, then env (matches hourly / 2h / 6h / daily)."""
    hours = int(os.getenv("SYNC_INTERVAL_HOURS", "1"))
    db = SessionLocal()
    try:
        from models import Setting

        row = db.query(Setting).filter(Setting.key == "sync_interval_hours").first()
        if row and row.value and str(row.value).strip().isdigit():
            v = int(row.value)
            if v in (1, 2, 6, 24):
                hours = v
    except Exception:
        logger.exception("Could not read sync_interval_hours from DB")
    finally:
        db.close()
    if hours not in (1, 2, 6, 24):
        hours = 1
    return hours


def _sync_job():
    from services.sync_service import run_gmail_sync

    db = SessionLocal()
    try:
        log = run_gmail_sync(db, full_historical=False)
        logger.info(
            "Scheduled Gmail sync finished: scanned=%s new=%s updates=%s success=%s",
            log.emails_scanned,
            log.new_applications,
            log.status_updates,
            log.success,
        )
    except Exception as e:
        logger.warning("Scheduled sync failed: %s", e)
    finally:
        db.close()


def schedule_background_sync(delay_seconds: float = 3.0, reason: str = "queued") -> None:
    """Run the same Gmail sync as the hourly job after a short delay (non-blocking)."""

    def run():
        import time

        time.sleep(delay_seconds)
        logger.info("Starting background Gmail sync (%s)", reason)
        _sync_job()

    threading.Thread(target=run, daemon=True, name=f"gmail-sync-{reason}").start()
    logger.info("Queued background Gmail sync (%s) in %.1fs", reason, delay_seconds)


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
    hours = _sync_interval_hours_from_db()
    _scheduler = BackgroundScheduler()
    _scheduler.add_job(_sync_job, IntervalTrigger(hours=hours), id="gmail_sync", replace_existing=True)
    _scheduler.add_job(_digest_job, IntervalTrigger(hours=24), id="daily_digest", replace_existing=True)
    _scheduler.start()
    logger.info("Scheduler started: Gmail sync every %sh (APScheduler)", hours)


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
