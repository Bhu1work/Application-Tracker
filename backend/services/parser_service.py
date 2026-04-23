import logging
import os
import re
from datetime import datetime
from typing import Any, Optional

from utils.helpers import company_from_sender, infer_source_from_sender, normalize_status
from utils.keywords import (
    ASSESSMENT_PHRASES,
    INCOMPLETE_PHRASES,
    INTERVIEW_PHRASES,
    OFFER_PHRASES,
    REJECTED_PHRASES,
)
from services import llm_service

logger = logging.getLogger(__name__)


def _text_blob(sender: str, subject: str, snippet: str) -> str:
    return f"{sender or ''} {subject or ''} {snippet or ''}".lower()


def _indeed_easy_apply_detected(t: str) -> bool:
    """Indeed Easy Apply receipts often include both Indeed and 'easy apply' but not 'thank you for applying'."""
    if "indeed" not in t and "indeedapply" not in t:
        return False
    return "easy apply" in t or "easyapply" in t


def _coerce_indeed_easy_apply_applied(sender: str, subject: str, snippet: str, status: str) -> str:
    """If the model says pending but this is clearly an Indeed Easy Apply submission, count it as applied."""
    if status != "pending":
        return status
    t = _text_blob(sender, subject, snippet)
    if not _indeed_easy_apply_detected(t):
        return status
    return "applied"


def keyword_status(sender: str, subject: str, snippet: str) -> str:
    t = _text_blob(sender, subject, snippet)
    for phrase in REJECTED_PHRASES:
        if phrase in t:
            return "rejected"
    for phrase in OFFER_PHRASES:
        if phrase in t:
            return "offer"
    for phrase in ASSESSMENT_PHRASES:
        if phrase in t:
            return "assessment"
    for phrase in INTERVIEW_PHRASES:
        if phrase in t:
            return "interview"
    for phrase in INCOMPLETE_PHRASES:
        if phrase in t:
            return "incomplete"
    if _indeed_easy_apply_detected(t):
        return "applied"
    if "thank you for applying" in t or "application received" in t or "we received your application" in t:
        return "applied"
    if "application" in t or "your application" in t:
        return "pending"
    return "pending"


def keyword_parse(sender: str, subject: str, snippet: str) -> dict[str, Any]:
    status = keyword_status(sender, subject, snippet)
    company = company_from_sender(sender)
    title_match = re.search(r"(?:position|role|opening)[:\s]+([^|\n\r]+)", subject + " " + snippet, re.I)
    job_title = title_match.group(1).strip()[:512] if title_match else None
    if not job_title:
        job_match = re.search(r"(?:for|to)\s+the\s+([^|\n\r]{4,120})\s+(?:position|role)", snippet or "", re.I)
        job_title = job_match.group(1).strip()[:512] if job_match else subject[:200]

    loc = None
    work_type = None
    blob = _text_blob(sender, subject, snippet)
    if "remote" in blob:
        work_type = "Remote"
        loc = "Remote"
    elif "hybrid" in blob:
        work_type = "Hybrid"
        loc = "Hybrid"
    elif re.search(r"\b(on-?site|office)\b", blob):
        work_type = "Onsite"

    emp = None
    if "full-time" in blob or "full time" in blob:
        emp = "Full-time"
    elif "contract" in blob:
        emp = "Contract"
    elif "part-time" in blob or "part time" in blob:
        emp = "Part-time"

    source = infer_source_from_sender(sender, snippet or "")
    return {
        "company_name": company,
        "job_title": job_title,
        "status": status,
        "location": loc,
        "work_type": work_type,
        "employment_type": emp,
        "notes": None,
        "confidence": 0.35,
        "llm_parsed": False,
    }


def parse_email(
    sender: str,
    subject: str,
    snippet: str,
    internal_date_ms: Optional[int] = None,
) -> dict[str, Any]:
    llm_enabled = os.getenv("LLM_ENABLED", "true").lower() in ("1", "true", "yes")
    result = None
    if llm_enabled:
        try:
            result = llm_service.parse_email_llm(sender, subject, snippet)
        except Exception as e:
            logger.warning("LLM parse exception, using keywords: %s", e)
            result = None

    if result:
        status = normalize_status(str(result.get("status") or "pending"))
        status = _coerce_indeed_easy_apply_applied(sender, subject, snippet, status)
        conf = result.get("confidence")
        try:
            conf_f = float(conf) if conf is not None else 0.75
        except (TypeError, ValueError):
            conf_f = 0.75
        company = result.get("company_name") or company_from_sender(sender)
        app_date = (
            datetime.utcfromtimestamp(internal_date_ms / 1000.0) if internal_date_ms else None
        )
        return {
            "company_name": company,
            "job_title": result.get("job_title"),
            "status": status,
            "location": result.get("location"),
            "work_type": result.get("work_type"),
            "employment_type": result.get("employment_type"),
            "notes": result.get("notes"),
            "confidence": conf_f,
            "llm_parsed": True,
            "application_date": app_date,
        }

    kw = keyword_parse(sender, subject, snippet)
    app_date = (
        datetime.utcfromtimestamp(internal_date_ms / 1000.0) if internal_date_ms else None
    )
    kw["application_date"] = app_date
    return kw
