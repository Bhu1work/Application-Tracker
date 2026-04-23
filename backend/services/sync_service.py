import json
import logging
import os
import threading
import time
from datetime import datetime, timedelta
from typing import Callable, Optional

from sqlalchemy.orm import Session

from models import Application, OAuthCredential, Setting, StatusHistory, SyncLog
from services import gmail_service
from services import parser_service
from utils.helpers import infer_source_from_sender, utcnow
from utils.keywords import DEFAULT_SENDER_DOMAINS, DEFAULT_SENDER_EMAILS, DEFAULT_SUBJECT_KEYWORDS

logger = logging.getLogger(__name__)

_sync_lock = threading.Lock()
_running_sync_id: Optional[int] = None


def _get_setting(db: Session, key: str, default: Optional[str] = None) -> Optional[str]:
    row = db.query(Setting).filter(Setting.key == key).first()
    return row.value if row and row.value is not None else default


def _set_setting(db: Session, key: str, value: str) -> None:
    row = db.query(Setting).filter(Setting.key == key).first()
    if not row:
        row = Setting(key=key, value=value)
        db.add(row)
    else:
        row.value = value
    db.commit()


def _json_setting(db: Session, key: str, default):
    raw = _get_setting(db, key)
    if not raw:
        return default
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return default


def get_merged_sender_domains(db: Session) -> list[str]:
    stored = _json_setting(db, "sender_domains", None)
    base = list(DEFAULT_SENDER_DOMAINS)
    if isinstance(stored, list) and stored:
        return list(dict.fromkeys(base + [s.strip() for s in stored if s]))
    return base


def get_merged_sender_emails(db: Session) -> list[str]:
    stored = _json_setting(db, "sender_emails", None)
    base = list(DEFAULT_SENDER_EMAILS)
    if isinstance(stored, list) and stored:
        return list(dict.fromkeys(base + [s.strip() for s in stored if s]))
    return base


def get_merged_subject_keywords(db: Session) -> list[str]:
    stored = _json_setting(db, "subject_keywords", None)
    base = list(DEFAULT_SUBJECT_KEYWORDS)
    if isinstance(stored, list) and stored:
        return list(dict.fromkeys(base + [s.strip() for s in stored if s]))
    return base


def _is_duplicate_window(
    db: Session,
    company: Optional[str],
    title: Optional[str],
    at: Optional[datetime],
    exclude_id: Optional[int] = None,
) -> bool:
    if not company or not title or not at:
        return False
    window_start = at - timedelta(minutes=10)
    window_end = at + timedelta(minutes=10)
    q = db.query(Application).filter(
        Application.company_name == company,
        Application.job_title == title,
        Application.application_date.isnot(None),
        Application.application_date >= window_start,
        Application.application_date <= window_end,
    )
    if exclude_id:
        q = q.filter(Application.id != exclude_id)
    return q.count() > 0


def upsert_application_from_parse(
    db: Session,
    thread_id: str,
    parsed: dict,
    raw_snippet: str,
    internal_date_ms: int,
    last_ms: int,
    sender: str,
) -> tuple[str, Optional[str]]:
    """Returns (event, detail) where event is 'new', 'updated', 'noop'."""
    existing = db.query(Application).filter(Application.thread_id == thread_id).first()
    status_date = datetime.utcfromtimestamp(last_ms / 1000.0)
    app_date = parsed.get("application_date") or datetime.utcfromtimestamp(internal_date_ms / 1000.0)

    if existing:
        old_status = existing.status
        new_status = parsed.get("status") or existing.status
        changed = old_status != new_status
        existing.company_name = parsed.get("company_name") or existing.company_name
        existing.job_title = parsed.get("job_title") or existing.job_title
        existing.location = parsed.get("location") or existing.location
        existing.work_type = parsed.get("work_type") or existing.work_type
        existing.employment_type = parsed.get("employment_type") or existing.employment_type
        existing.notes = parsed.get("notes") or existing.notes
        existing.source = infer_source_from_sender(sender, raw_snippet)
        existing.raw_snippet = raw_snippet[:2000]
        existing.llm_parsed = bool(parsed.get("llm_parsed", False))
        existing.llm_confidence = parsed.get("confidence")
        existing.status_date = status_date
        existing.application_date = existing.application_date or app_date
        existing.updated_at = utcnow()
        if changed:
            existing.status = new_status
            db.add(
                StatusHistory(
                    application_id=existing.id,
                    old_status=old_status,
                    new_status=new_status,
                    change_source="auto",
                )
            )
            db.commit()
            return "updated", f"{old_status}->{new_status}"
        db.commit()
        return "noop", None

    company = parsed.get("company_name")
    title = parsed.get("job_title")
    app_date_val = parsed.get("application_date") or datetime.utcfromtimestamp(internal_date_ms / 1000.0)
    is_dup = _is_duplicate_window(db, company, title, app_date_val)
    row = Application(
        thread_id=thread_id,
        company_name=company,
        job_title=title,
        status=parsed.get("status") or "pending",
        status_date=status_date,
        application_date=app_date,
        source=infer_source_from_sender(sender, raw_snippet),
        location=parsed.get("location"),
        work_type=parsed.get("work_type"),
        employment_type=parsed.get("employment_type"),
        notes=parsed.get("notes"),
        raw_snippet=raw_snippet[:2000],
        is_duplicate=is_dup,
        llm_parsed=bool(parsed.get("llm_parsed", False)),
        llm_confidence=parsed.get("confidence"),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    db.add(
        StatusHistory(
            application_id=row.id,
            old_status=None,
            new_status=row.status,
            change_source="auto",
        )
    )
    db.commit()
    return "new", None


def _progress_cb_factory(log_id: int, db_factory: Callable[[], Session]):
    def inner(scanned: int, page_token: Optional[str]):
        db = db_factory()
        try:
            row = db.query(SyncLog).filter(SyncLog.id == log_id).first()
            if row:
                row.progress_message = f"Listed {scanned} threads…"
                db.commit()
        finally:
            db.close()

    return inner


def run_gmail_sync(db: Session, full_historical: bool = False) -> SyncLog:
    global _running_sync_id
    if not db.query(OAuthCredential).first():
        raise RuntimeError("Connect Gmail first (OAuth).")

    if not _sync_lock.acquire(blocking=False):
        running = db.query(SyncLog).filter(SyncLog.sync_completed_at.is_(None)).order_by(SyncLog.id.desc()).first()
        if running:
            return running
        raise RuntimeError("Sync already running.")

    log = SyncLog(sync_started_at=utcnow(), emails_scanned=0, new_applications=0, status_updates=0)
    db.add(log)
    db.commit()
    db.refresh(log)
    _running_sync_id = log.id

    domains = get_merged_sender_domains(db)
    emails = get_merged_sender_emails(db)
    subjects = get_merged_subject_keywords(db)
    base_q = gmail_service.build_gmail_query(domains, emails, subjects)

    full_done = (_get_setting(db, "full_historical_done") or "").lower() == "true"
    incremental_q = base_q
    if not full_historical and full_done:
        last_ms = _get_setting(db, "last_max_internal_ms")
        if last_ms and last_ms.isdigit():
            after_dt = datetime.utcfromtimestamp(int(last_ms) / 1000.0) - timedelta(days=1)
            incremental_q = f"{base_q} after:{after_dt.year}/{after_dt.month:02d}/{after_dt.day:02d}"

    query = base_q if (full_historical or not full_done) else incremental_q

    def db_session_factory():
        from database import SessionLocal

        return SessionLocal()

    try:

        def progress_cb(count: int, token: Optional[str]):
            inner = _progress_cb_factory(log.id, db_session_factory)
            inner(count, token)

        thread_refs = gmail_service.iter_matching_threads(db, query, progress_cb=progress_cb)
        max_internal = int(_get_setting(db, "last_max_internal_ms") or "0")

        new_ct = 0
        upd_ct = 0
        scanned = 0
        total_lifetime = int(_get_setting(db, "total_emails_scanned") or "0")

        for ref in thread_refs:
            tid = ref["id"]
            detail = gmail_service.fetch_thread_detail(db, tid)
            if not detail:
                continue
            fields = gmail_service.thread_to_parse_fields(detail)
            sender = fields.get("sender") or ""
            subject = fields.get("subject") or ""
            snippet = fields.get("snippet") or ""
            internal = int(fields.get("internal_date_ms") or 0)
            last_ms = int(fields.get("last_message_internal_ms") or internal)
            max_internal = max(max_internal, last_ms)

            parsed = parser_service.parse_email(sender, subject, snippet, internal_date_ms=internal)

            evt, _ = upsert_application_from_parse(
                db,
                tid,
                parsed,
                snippet,
                internal,
                last_ms,
                sender,
            )
            scanned += 1
            if evt == "new":
                new_ct += 1
            elif evt == "updated":
                upd_ct += 1
            total_lifetime += 1

            log.emails_scanned = scanned
            log.new_applications = new_ct
            log.status_updates = upd_ct
            log.progress_message = f"Processed thread {scanned}"
            db.commit()
            time.sleep(0.05)

        _set_setting(db, "full_historical_done", "true")
        _set_setting(db, "last_max_internal_ms", str(max_internal))
        _set_setting(db, "total_emails_scanned", str(total_lifetime))
        _set_setting(db, "last_sync_completed_at", datetime.utcnow().isoformat() + "Z")

        log.sync_completed_at = utcnow()
        log.success = True
        db.commit()
        return log
    except Exception as e:
        logger.exception("Sync failed")
        log.sync_completed_at = utcnow()
        log.success = False
        log.errors = str(e)[:4000]
        db.commit()
        raise
    finally:
        _sync_lock.release()
        _running_sync_id = None


def is_sync_running() -> bool:
    return _sync_lock.locked()


def get_running_sync_id() -> Optional[int]:
    return _running_sync_id
