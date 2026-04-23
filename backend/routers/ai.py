import json
import os

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import Setting
from routers.metrics import dashboard_metrics
from schemas import AIStatusOut, DailyInsightOut, MatchScoreOut, MatchScoreRequest, OllamaModelsOut
from services import llm_service

router = APIRouter(prefix="/api/ai", tags=["ai"])


def _setting(db: Session, key: str):
    return db.query(Setting).filter(Setting.key == key).first()


@router.post("/match-score", response_model=MatchScoreOut)
def match_score(body: MatchScoreRequest, db: Session = Depends(get_db)):
    row = _setting(db, "user_profile_summary")
    profile = row.value if row and row.value else "Experienced tech professional seeking new opportunities."
    model_row = _setting(db, "ollama_model")
    model = model_row.value if model_row and model_row.value else os.getenv("OLLAMA_MODEL", "phi3")
    data = llm_service.match_score(body.job_description, profile, model=model)
    if not data:
        return MatchScoreOut(score=5.0, strengths=[], gaps=["LLM unavailable"], recommendation="Apply")
    try:
        score = float(data.get("score", 5))
        score = max(1.0, min(10.0, score))
        strengths = list(data.get("strengths") or [])[:12]
        gaps = list(data.get("gaps") or [])[:12]
        rec = str(data.get("recommendation") or "Apply")
        return MatchScoreOut(score=score, strengths=strengths, gaps=gaps, recommendation=rec)
    except Exception:
        return MatchScoreOut(score=5.0, strengths=[], gaps=["Could not parse LLM output"], recommendation="Apply")


@router.get("/daily-insight", response_model=DailyInsightOut)
def daily_insight(db: Session = Depends(get_db)):
    m = dashboard_metrics(db)
    metrics_json = json.dumps(m.model_dump())
    model_row = _setting(db, "ollama_model")
    model = model_row.value if model_row and model_row.value else os.getenv("OLLAMA_MODEL", "phi3")
    text = llm_service.daily_insight(metrics_json, model=model)
    if not text:
        text = (
            f"You have {m.total_applications} applications tracked. "
            f"Response rate is {m.response_rate_pct}%. Keep following up on outstanding items."
        )
    return DailyInsightOut(insight=text, generated_at=None)


@router.get("/ollama-models", response_model=OllamaModelsOut)
def ollama_models_list():
    """Installed model tags from the Ollama daemon (for Settings dropdown)."""
    data = llm_service.list_ollama_models()
    return OllamaModelsOut(
        reachable=data["reachable"],
        models=data["models"],
        detail=data.get("detail"),
    )


@router.get("/status", response_model=AIStatusOut)
def ai_status(db: Session = Depends(get_db)):
    model_row = _setting(db, "ollama_model")
    model = model_row.value if model_row and model_row.value else os.getenv("OLLAMA_MODEL", "phi3")
    le = _setting(db, "llm_enabled")
    llm_raw = le.value if le else os.getenv("LLM_ENABLED", "true")
    llm_on = str(llm_raw).lower() in ("1", "true", "yes")
    ok, msg = llm_service.check_llm_status(model=model)
    return AIStatusOut(ollama_reachable=ok, model=msg, llm_enabled=llm_on)


class ModelBody(BaseModel):
    model: str


@router.post("/model")
def switch_model(body: ModelBody, db: Session = Depends(get_db)):
    r = db.query(Setting).filter(Setting.key == "ollama_model").first()
    if not r:
        db.add(Setting(key="ollama_model", value=body.model))
    else:
        r.value = body.model
    db.commit()
    os.environ["OLLAMA_MODEL"] = body.model
    return {"model": body.model}
