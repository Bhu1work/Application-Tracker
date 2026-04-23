from collections import defaultdict
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from database import get_db
from models import Application
from schemas import CompanyTop, MetricsOut, ResponseRateWeek, SourceBreakdown, StatusBreakdown, TimelinePoint
from utils.helpers import infer_role_bucket

router = APIRouter(prefix="/api/metrics", tags=["metrics"])

RESPONSE_STATUSES = {"rejected", "assessment", "interview", "offer"}


def _week_start(d: datetime) -> datetime:
    return (d - timedelta(days=d.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)


@router.get("", response_model=MetricsOut)
def dashboard_metrics(db: Session = Depends(get_db)):
    rows = db.query(Application).filter(Application.archived.is_(False)).all()
    total = len(rows)
    rejected = sum(1 for r in rows if r.status == "rejected")
    responded = sum(1 for r in rows if r.status in RESPONSE_STATUSES)
    active = sum(1 for r in rows if r.status in ("assessment", "interview"))

    now = datetime.utcnow()
    week_ago = now - timedelta(days=7)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    this_week = sum(
        1
        for r in rows
        if r.application_date and r.application_date.replace(tzinfo=None) >= week_ago.replace(tzinfo=None)
    )
    today = sum(
        1
        for r in rows
        if r.application_date and r.application_date.replace(tzinfo=None) >= today_start.replace(tzinfo=None)
    )

    rejection_rate = (rejected / total * 100.0) if total else 0.0
    response_rate = (responded / total * 100.0) if total else 0.0

    deltas = []
    for r in rows:
        if not r.application_date or not r.status_date:
            continue
        ad = r.application_date.replace(tzinfo=None)
        sd = r.status_date.replace(tzinfo=None)
        if sd > ad and r.status in RESPONSE_STATUSES:
            deltas.append((sd - ad).total_seconds() / 86400.0)
    avg_days = sum(deltas) / len(deltas) if deltas else None

    return MetricsOut(
        total_applications=total,
        rejection_rate_pct=round(rejection_rate, 2),
        response_rate_pct=round(response_rate, 2),
        active_pipeline=active,
        applications_this_week=this_week,
        applications_today=today,
        avg_days_to_response=round(avg_days, 2) if avg_days is not None else None,
    )


@router.get("/timeline")
def timeline(db: Session = Depends(get_db), days: int = 30):
    start = datetime.utcnow().date() - timedelta(days=days - 1)
    rows = db.query(Application).filter(Application.application_date.isnot(None)).all()
    counts: dict[str, int] = defaultdict(int)
    for r in rows:
        if not r.application_date:
            continue
        d = r.application_date.date()
        if d >= start:
            counts[str(d)] += 1
    out = []
    cur = start
    end = datetime.utcnow().date()
    while cur <= end:
        out.append(TimelinePoint(date=str(cur), count=counts.get(str(cur), 0)))
        cur += timedelta(days=1)
    return out


@router.get("/status")
def by_status(db: Session = Depends(get_db)):
    rows = db.query(Application.status, func.count(Application.id)).group_by(Application.status).all()
    return [StatusBreakdown(status=s, count=c) for s, c in rows]


@router.get("/companies")
def top_companies(db: Session = Depends(get_db), limit: int = 10):
    rows = (
        db.query(Application.company_name, func.count(Application.id))
        .filter(Application.company_name.isnot(None))
        .group_by(Application.company_name)
        .order_by(func.count(Application.id).desc())
        .limit(limit)
        .all()
    )
    return [CompanyTop(company=n or "Unknown", count=c) for n, c in rows]


@router.get("/sources")
def by_source(db: Session = Depends(get_db)):
    rows = db.query(Application.source, func.count(Application.id)).group_by(Application.source).all()
    return [SourceBreakdown(source=s or "Unknown", count=c) for s, c in rows]


@router.get("/response-rate")
def response_rate_weekly(db: Session = Depends(get_db), weeks: int = 12):
    rows = db.query(Application).all()
    buckets: dict[str, list] = defaultdict(list)
    for r in rows:
        if not r.application_date:
            continue
        ad = r.application_date.replace(tzinfo=None)
        ws = _week_start(ad)
        buckets[str(ws.date())].append(r)

    out = []
    keys = sorted(buckets.keys())[-weeks:]
    for k in keys:
        apps = buckets[k]
        total = len(apps)
        responded = sum(1 for a in apps if a.status in RESPONSE_STATUSES)
        pct = (responded / total * 100.0) if total else 0.0
        out.append(ResponseRateWeek(week_start=k, response_rate_pct=round(pct, 2)))
    return out


@router.get("/roles")
def roles_breakdown(db: Session = Depends(get_db)):
    rows = db.query(Application).filter(Application.archived.is_(False)).all()
    buckets: dict[str, int] = defaultdict(int)
    for r in rows:
        buckets[infer_role_bucket(r.job_title)] += 1
    return [{"role": k, "count": v} for k, v in buckets.items()]


@router.get("/time-to-response")
def time_to_response_hist(db: Session = Depends(get_db)):
    bins = [0, 1, 3, 7, 14, 30, 90, 9999]
    labels = ["0-1d", "1-3d", "3-7d", "7-14d", "14-30d", "30-90d", "90d+"]
    counts = [0] * (len(bins) - 1)
    rows = db.query(Application).all()
    for r in rows:
        if not r.application_date or not r.status_date:
            continue
        ad = r.application_date.replace(tzinfo=None)
        sd = r.status_date.replace(tzinfo=None)
        if sd <= ad or r.status not in RESPONSE_STATUSES:
            continue
        days = (sd - ad).total_seconds() / 86400.0
        for i in range(len(bins) - 1):
            if bins[i] <= days < bins[i + 1]:
                counts[i] += 1
                break
    return [{"label": labels[i], "count": counts[i]} for i in range(len(labels))]


@router.get("/funnel")
def funnel(db: Session = Depends(get_db)):
    order = ["applied", "pending", "assessment", "interview", "offer"]
    rows = db.query(Application).filter(Application.archived.is_(False)).all()
    counts = {k: 0 for k in order}
    for r in rows:
        if r.status in counts:
            counts[r.status] += 1
    total = sum(counts.values()) or 1
    out = []
    for k in order:
        c = counts[k]
        out.append({"stage": k, "count": c, "pct": round(c / total * 100, 2)})
    return out


@router.get("/heatmap")
def heatmap(db: Session = Depends(get_db), days: int = 365):
    end = datetime.utcnow().date()
    start = end - timedelta(days=days - 1)
    rows = db.query(Application).filter(Application.application_date.isnot(None)).all()
    counts: dict[str, int] = defaultdict(int)
    for r in rows:
        ad = r.application_date
        if getattr(ad, "tzinfo", None):
            ad = ad.replace(tzinfo=None)
        d = ad.date()
        if start <= d <= end:
            counts[str(d)] += 1
    return [{"date": str(d), "count": counts.get(str(d), 0)} for d in _daterange(start, end)]


def _daterange(start, end):
    cur = start
    while cur <= end:
        yield cur
        cur += timedelta(days=1)
