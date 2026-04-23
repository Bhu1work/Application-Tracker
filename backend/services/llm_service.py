import json
import logging
import os
import re
from typing import Any, Optional

import httpx

logger = logging.getLogger(__name__)

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
TIMEOUT_SEC = float(os.getenv("OLLAMA_TIMEOUT_SEC", "90"))
CLOUD_TIMEOUT_SEC = float(os.getenv("OPENAI_TIMEOUT_SEC", "120"))


def _ollama_model() -> str:
    return os.getenv("OLLAMA_MODEL", "phi3")


def _openai_api_key() -> str:
    return (os.getenv("OPENAI_API_KEY") or os.getenv("OPENAI_COMPATIBLE_API_KEY") or "").strip()


def _openai_base_url() -> str:
    return (os.getenv("OPENAI_BASE_URL") or "https://api.openai.com/v1").rstrip("/")


def _cloud_model_name(model_from_caller: Optional[str]) -> str:
    """When using OpenAI-compatible APIs, prefer OPENAI_MODEL env, then Settings value, then default."""
    return (
        os.getenv("OPENAI_MODEL")
        or os.getenv("CLOUD_MODEL")
        or model_from_caller
        or "gpt-4o-mini"
    )


def _openai_compatible_chat(messages: list[dict], model: Optional[str] = None) -> Optional[str]:
    """Any OpenAI-compatible endpoint: OpenAI, Groq, Together, OpenRouter, vLLM, etc."""
    key = _openai_api_key()
    if not key:
        return None
    m = _cloud_model_name(model)
    url = f"{_openai_base_url()}/chat/completions"
    payload = {"model": m, "messages": messages, "temperature": 0.4}
    headers = {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}
    try:
        with httpx.Client(timeout=CLOUD_TIMEOUT_SEC) as client:
            r = client.post(url, json=payload, headers=headers)
            r.raise_for_status()
            data = r.json()
            choices = data.get("choices") or []
            if not choices:
                return None
            msg = choices[0].get("message") or {}
            return msg.get("content")
    except Exception as e:
        logger.warning("OpenAI-compatible chat failed (%s): %s", url, e)
        return None


def list_ollama_models() -> dict[str, Any]:
    """Tags currently pulled on the Ollama server (for Settings UI)."""
    try:
        with httpx.Client(timeout=8.0) as client:
            r = client.get(f"{OLLAMA_BASE_URL}/api/tags")
            r.raise_for_status()
            names = []
            for x in r.json().get("models") or []:
                n = (x.get("name") or "").strip()
                if n:
                    names.append(n)
            names.sort(key=str.lower)
            return {"reachable": True, "models": names, "detail": None}
    except Exception as e:
        logger.warning("Ollama /api/tags failed: %s", e)
        return {"reachable": False, "models": [], "detail": str(e)[:300]}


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


def _chat(messages: list[dict], model: Optional[str] = None) -> Optional[str]:
    """Prefer cloud OpenAI-compatible API when configured; fall back to Ollama."""
    if os.getenv("LLM_ENABLED", "true").lower() not in ("1", "true", "yes"):
        return None
    if _openai_api_key():
        text = _openai_compatible_chat(messages, model=model)
        if text:
            return text
        logger.info("Cloud LLM returned empty or failed; falling back to Ollama")
    return _ollama_chat(messages, model=model)


def parse_email_llm(sender: str, subject: str, snippet: str) -> Optional[dict[str, Any]]:
    body = snippet[:4000] if snippet else ""
    prompt = f"""You are a job application email parser. Extract structured data.

Sender: {sender}
Subject: {subject}
Content: {body}

Rules: If this is an Indeed Easy Apply confirmation (user submitted an application via Easy Apply), status must be "applied" unless the email is a rejection or requests next steps (assessment/interview).

Output rules: Respond with ONE raw JSON object only. No markdown, no code fences, no explanation before or after.

JSON shape (use null where unknown):
{{
  "company_name": "string or null",
  "job_title": "string or null",
  "status": "applied|rejected|assessment|interview|incomplete|offer|pending",
  "location": "city/Remote/Hybrid or null",
  "work_type": "Remote|Hybrid|Onsite or null",
  "employment_type": "Full-time|Contract|Part-time or null",
  "notes": "1 sentence notable detail or null",
  "confidence": 0.0
}}"""

    messages = [{"role": "user", "content": prompt}]
    raw = _chat(messages)
    if not raw:
        return None
    return _extract_json_obj(raw)


def _extract_json_obj(text: str) -> Optional[dict]:
    text = text.strip()
    text = re.sub(r"^\s*```(?:json)?\s*", "", text, flags=re.IGNORECASE)
    text = re.sub(r"\s*```\s*$", "", text)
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
    return _chat(messages, model=model)


def match_score(job_description: str, profile_summary: str, model: Optional[str] = None) -> Optional[dict]:
    prompt = f"""Score how well this job matches the candidate profile for fit (not keyword stuffing).
Output ONE raw JSON object only. No markdown fences, no text before or after.

JSON shape:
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
    raw = _chat(messages, model=model)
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
Answer with ONE raw JSON object only: {{"same_job": true|false}}

A: company="{a_company}", title="{a_title}"
B: company="{b_company}", title="{b_title}"
"""
    messages = [{"role": "user", "content": prompt}]
    raw = _chat(messages, model=model)
    if not raw:
        return None
    data = _extract_json_obj(raw)
    if not data:
        return None
    return bool(data.get("same_job"))


def check_llm_status(model: Optional[str] = None) -> tuple[bool, str]:
    """Reports whether an LLM call can succeed (cloud API key or local Ollama)."""
    if _openai_api_key():
        m = _cloud_model_name(model)
        host = _openai_base_url().replace("https://", "").replace("http://", "")[:48]
        return True, f"Cloud · {host} · {m}"
    return check_ollama_status(model)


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
