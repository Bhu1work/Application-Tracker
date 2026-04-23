import json
import os
import re
from datetime import datetime
from typing import Any, Optional

from cryptography.fernet import Fernet

_fernet: Optional[Fernet] = None


def get_fernet() -> Fernet:
    global _fernet
    if _fernet is not None:
        return _fernet
    key = os.getenv("ENCRYPTION_KEY", "").strip()
    if not key:
        raise RuntimeError("ENCRYPTION_KEY is required in the environment.")
    _fernet = Fernet(key.encode())
    return _fernet


def encrypt_str(plain: str) -> str:
    return get_fernet().encrypt(plain.encode()).decode()


def decrypt_str(token: str) -> str:
    return get_fernet().decrypt(token.encode()).decode()


def utcnow() -> datetime:
    return datetime.utcnow()


def parse_json_setting(raw: Optional[str], default: Any) -> Any:
    if not raw:
        return default
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return default


def company_from_sender(sender: str) -> Optional[str]:
    if not sender:
        return None
    match = re.search(r"[@<]([^>@\s]+)", sender)
    if not match:
        return None
    domain = match.group(1).lower()
    if "indeed" in domain:
        return "Indeed"
    parts = domain.split(".")
    if len(parts) >= 2:
        name = parts[-2]
        if name in ("mail", "email", "myworkday", "notifications"):
            name = parts[-3] if len(parts) > 2 else name
        return name.replace("-", " ").title()
    return domain.title()


def normalize_status(s: str) -> str:
    s = (s or "").strip().lower()
    allowed = {"applied", "rejected", "assessment", "interview", "pending", "incomplete", "offer"}
    return s if s in allowed else "pending"


def infer_source_from_sender(sender: str, body_hint: str = "") -> str:
    combined = f"{sender} {body_hint}".lower()
    if "indeed" in combined:
        return "Indeed"
    if "linkedin" in combined:
        return "LinkedIn"
    if "greenhouse" in combined:
        return "Greenhouse"
    if "workday" in combined or "myworkday" in combined:
        return "Workday"
    if "lever" in combined:
        return "Lever"
    return "Direct"


def infer_role_bucket(job_title: Optional[str]) -> str:
    if not job_title:
        return "Other"
    t = job_title.lower()
    if "engineer" in t or "developer" in t or "devops" in t:
        return "Engineer"
    if "scientist" in t or "research" in t:
        return "Scientist"
    if "analyst" in t or "analytics" in t:
        return "Analyst"
    if "architect" in t:
        return "Architect"
    return "Other"
