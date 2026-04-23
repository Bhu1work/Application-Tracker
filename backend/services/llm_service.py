import json
import logging
import os
import re
from typing import Any, Optional

import httpx

logger = logging.getLogger(__name__)

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
TIMEOUT_SEC = 30.0


def _ollama_model() -> str:
    return os.getenv("OLLAMA_MODEL", "phi3")


def _ollama_chat(messages: list[dict], model: Optional[str] = None) -> Optional[str]:
    if os.getenv("LLM_ENABLED", "true").lower() not in ("1", "true", "yes"):
        return None
    m = model or _ollama_model()
    url = f"{OLLAMA_BASE_URL}/api/chat"
    payload = {"model": m, "messages": messages, "stream": False}
    try:
        with httpx.Client(timeout=TIMEOUT_SEC) as client:
            r = client.post(url, json=payload)
            r.raise_for_status()
            data = r.json()
            msg = data.get("message") or {}
            return msg.get("content")
    except Exception as e:
        logger.warning("Ollama chat failed: %s", e)
        return None


def parse_email_llm(sender: str, subject: str, snippet: str) -> Optional[dict[str, Any]]:
    body = snippet[:4000] if snippet else ""
    prompt = f"""You are a job application email parser. Extract structured data.

Sender: {sender}
Subject: {subject}
Content: {body}

Return ONLY valid JSON:
{{
  "company_name": "string or null",
  "job_title": "string or null",
  "status": "applied|rejected|assessment|interview|incomplete|offer|pending",
  "location": "city/Remote/Hybrid or null",
  "work_type": "Remote|Hybrid|Onsite or null",
  "employment_type": "Full-time|Contract|Part-time or null",
  "notes": "1 sentence notable detail or null",
  "confidence": 0.0 to 1.0
}}"""

    messages = [{"role": "user", "content": prompt}]
    raw = _ollama_chat(messages)
    if not raw:
        return None
    return _extract_json_obj(raw)


def _extract_json_obj(text: str) -> Optional[dict]:
    text = text.strip()
    m = re.search(r"\{[\s\S]*\}", text)
    if not m:
        return None
    try:
        return json.loads(m.group())
    except json.JSONDecodeError:
        return None


def daily_insight(metrics_json: str, model: Optional[str] = None) -> Optional[str]:
    prompt = f"""You are a job search coach. Based on these metrics, write a 3-4
sentence actionable summary. Be specific, honest, encouraging.
Focus on: response rate, what needs action today, what is working.
Write in second person. Metrics: {metrics_json}"""
    messages = [{"role": "user", "content": prompt}]
    return _ollama_chat(messages, model=model)


def match_score(job_description: str, profile_summary: str, model: Optional[str] = None) -> Optional[dict]:
    prompt = f"""Score how well this job matches the candidate profile for fit (not keyword stuffing).
Return ONLY valid JSON:
{{
  "score": <number 1-10>,
  "strengths": ["..."],
  "gaps": ["..."],
  "recommendation": "Apply|Skip|Strong Apply"
}}

Candidate profile:
{profile_summary}

Job description:
{job_description[:8000]}
"""
    messages = [{"role": "user", "content": prompt}]
    raw = _ollama_chat(messages, model=model)
    if not raw:
        return None
    data = _extract_json_obj(raw)
    return data


def dedupe_llm_company_pair(
    a_company: str,
    a_title: str,
    b_company: str,
    b_title: str,
    model: Optional[str] = None,
) -> Optional[bool]:
    prompt = f"""Are these two job applications likely the same role at the same employer?
Answer ONLY JSON: {{"same_job": true|false}}

A: company="{a_company}", title="{a_title}"
B: company="{b_company}", title="{b_title}"
"""
    messages = [{"role": "user", "content": prompt}]
    raw = _ollama_chat(messages, model=model)
    if not raw:
        return None
    data = _extract_json_obj(raw)
    if not data:
        return None
    return bool(data.get("same_job"))


def check_ollama_status(model: Optional[str] = None) -> tuple[bool, str]:
    m = model or _ollama_model()
    base = m.split(":")[0]
    try:
        with httpx.Client(timeout=5.0) as client:
            r = client.get(f"{OLLAMA_BASE_URL}/api/tags")
            r.raise_for_status()
            models = [x.get("name", "") for x in r.json().get("models", [])]
            ok = any(name.split(":")[0] == base or name.startswith(m) for name in models)
            return True, m if ok else f"{m} (not pulled — run ollama pull {m})"
    except Exception as e:
        logger.warning("Ollama status check failed: %s", e)
        return False, str(e)[:120]
