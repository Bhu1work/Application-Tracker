import re
from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from database import get_db
from models import Application
from schemas import (
    BriefingOut,
    BriefingRoleCount,
    BriefingRow,
    BriefingStats,
    CompanyTop,
    MetricsOut,
    ResponseRateWeek,
    SourceBreakdown,
    StatusBreakdown,
    TimelinePoint,
)
from utils.helpers import infer_role_bucket

router = APIRouter(prefix="/api/metrics", tags=["metrics"])

RESPONSE_STATUSES = {"rejected", "assessment", "interview", "offer"}


def _parse_iso_date_q(s: Optional[str]) -> Optional[date]:
    if not s:
        return None
    try:
        raw = s.replace("Z", "+00:00")
        return datetime.fromisoformat(raw[:10]).date()
    except ValueError:
        return None


def _effective_app_date(r: Application) -> date:
    if r.application_date:
        ad = r.application_date
        if getattr(ad, "tzinfo", None):
            ad = ad.replace(tzinfo=None)
        return ad.date()
    cu = r.created_at
    if getattr(cu, "tzinfo", None):
        cu = cu.replace(tzinfo=None)
    return cu.date()


def _subtitle_for(r: Application, max_len: int = 280) -> Optional[str]:
    raw = (r.notes or r.raw_snippet or "").strip()
    raw = re.sub(r"\s+", " ", raw)
    if not raw:
        return None
    if len(raw) <= max_len:
        return raw
    return raw[: max_len - 1] + "…"


def _same_day_rejection(r: Application) -> bool:
    if r.status != "rejected" or not r.application_date or not r.status_date:
        return False
    ad = r.application_date.replace(tzinfo=None).date()
    sd = r.status_date.replace(tzinfo=None).date()
    return ad == sd


def _notable_application(r: Application) -> bool:
    t = (r.job_title or "").lower()
    keys = (
        "director",
        "principal",
        "staff ",
        "head of",
        "chief ",
        "vice president",
        "vp,",
        "vp ",
        " fellow",
        "distinguished",
        "president",
    )
    if any(k in t for k in keys):
        return True
    pn = (r.personal_notes or "").strip()
    return len(pn) > 20


def _briefing_row(r: Application) -> BriefingRow:
    ad = r.application_date
    sd = r.status_date
    return BriefingRow(
        id=r.id,
        company_name=r.company_name,
        job_title=r.job_title,
        status=r.status,
        application_date=ad.date().isoformat() if ad else None,
        status_date=sd.date().isoformat() if sd else None,
        subtitle=_subtitle_for(r),
        source=r.source,
        location=r.location,
        same_day_rejection=_same_day_rejection(r),
    )


def _sort_ts_dt(dt: Optional[datetime]) -> datetime:
    if not dt:
        return datetime.min.replace(tzinfo=None)
    return dt.replace(tzinfo=None) if getattr(dt, "tzinfo", None) else dt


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


@router.get("/briefing", response_model=BriefingOut)
def briefing_summary(
    db: Session = Depends(get_db),
    date_from: Optional[str] = Query(None, description="Inclusive start date (YYYY-MM-DD)"),
    date_to: Optional[str] = Query(None, description="Inclusive end date (YYYY-MM-DD)"),
):
    """Role-mix + sectioned lists for a narrative dashboard (Claude-style briefing)."""
    today = datetime.utcnow().date()
    df = _parse_iso_date_q(date_from) or (today - timedelta(days=6))
    dt = _parse_iso_date_q(date_to) or today
    if df > dt:
        df, dt = dt, df

    rows = db.query(Application).filter(Application.archived.is_(False)).all()
    window = [r for r in rows if df <= _effective_app_date(r) <= dt]

    total = len(window)
    rejections = sum(1 for r in window if r.status == "rejected")
    pending_review = sum(1 for r in window if r.status in ("pending", "applied"))
    pipeline_active = sum(1 for r in window if r.status in ("assessment", "interview"))
    offers = sum(1 for r in window if r.status == "offer")
    incomplete = sum(1 for r in window if r.status == "incomplete")

    companies: set[str] = set()
    for r in window:
        if r.company_name:
            companies.add(r.company_name.strip().lower())
    unique_companies = len(companies)

    span_days = (dt - df).days + 1
    per_day_avg = round(total / span_days, 1) if span_days else 0.0

    day_counts: dict[str, int] = defaultdict(int)
    for r in window:
        d = _effective_app_date(r)
        day_counts[str(d)] += 1
    counts_list = list(day_counts.values()) if day_counts else [0]
    per_day_min = min(counts_list)
    per_day_max = max(counts_list)

    role_buckets: dict[str, int] = defaultdict(int)
    for r in window:
        role_buckets[infer_role_bucket(r.job_title)] += 1
    roles_out = [
        BriefingRoleCount(role=k, count=v) for k, v in sorted(role_buckets.items(), key=lambda x: -x[1])
    ]

    timeline: list[TimelinePoint] = []
    cur = df
    while cur <= dt:
        timeline.append(TimelinePoint(date=str(cur), count=day_counts.get(str(cur), 0)))
        cur += timedelta(days=1)

    rejected_sorted = sorted(
        [r for r in window if r.status == "rejected"],
        key=lambda x: _sort_ts_dt(x.status_date or x.updated_at),
        reverse=True,
    )[:30]

    pending_sorted = sorted(
        [r for r in window if r.status in ("pending", "applied")],
        key=lambda x: _sort_ts_dt(x.application_date or x.created_at),
        reverse=True,
    )[:28]

    pipeline_sorted = sorted(
        [r for r in window if r.status in ("assessment", "interview", "offer")],
        key=lambda x: _sort_ts_dt(x.status_date or x.updated_at),
        reverse=True,
    )[:22]

    incomplete_sorted = sorted(
        [r for r in window if r.status == "incomplete"],
        key=lambda x: _sort_ts_dt(x.updated_at),
        reverse=True,
    )[:18]

    notable_candidates = [r for r in window if _notable_application(r)]
    notable_sorted: list[Application] = []
    seen_ids: set[int] = set()
    for r in sorted(notable_candidates, key=lambda x: _sort_ts_dt(x.updated_at), reverse=True):
        if r.id in seen_ids:
            continue
        seen_ids.add(r.id)
        notable_sorted.append(r)
        if len(notable_sorted) >= 14:
            break

    bullets: list[str] = []
    if total:
        bullets.append(
            f"In this window you logged {total} application(s) across {unique_companies} distinct compan"
            f"{'ies' if unique_companies != 1 else 'y'} ({span_days} calendar days). Average ≈ {per_day_avg} per day "
            f"(range {per_day_min}–{per_day_max} per day)."
        )
    top_roles = sorted(role_buckets.items(), key=lambda x: -x[1])[:3]
    if top_roles:
        bullets.append(
            "Role mix: " + ", ".join(f"{k} ({v})" for k, v in top_roles) + "."
        )
    if incomplete:
        bullets.append(
            f"{incomplete} application(s) are incomplete — finish portals or abandon stale drafts."
        )
    if rejections:
        bullets.append(f"{rejections} rejection(s) in this period. Scan subtitles for ATS vs human signals.")
    assess_only = [r for r in window if r.status == "assessment"]
    if assess_only:
        bullets.append(
            f"{len(assess_only)} assessment(s) outstanding — prioritize before deadlines."
        )

    if df.month == dt.month and df.year == dt.year:
        range_label = f"{df.strftime('%b')} {df.day}–{dt.day}, {dt.year}"
    else:
        range_label = f"{df.strftime('%b %d, %Y')} – {dt.strftime('%b %d, %Y')}"

    stats = BriefingStats(
        total_applications=total,
        confirmed_rejections=rejections,
        pending_review=pending_review,
        pipeline_active=pipeline_active,
        offers=offers,
        incomplete=incomplete,
        applications_per_day_avg=per_day_avg,
        applications_per_day_min=per_day_min,
        applications_per_day_max=per_day_max,
        unique_companies=unique_companies,
        span_days=span_days,
    )

    return BriefingOut(
        range_label=range_label,
        date_from=str(df),
        date_to=str(dt),
        stats=stats,
        roles=roles_out,
        applications_by_day=timeline,
        rejected=[_briefing_row(r) for r in rejected_sorted],
        pending=[_briefing_row(r) for r in pending_sorted],
        pipeline=[_briefing_row(r) for r in pipeline_sorted],
        incomplete=[_briefing_row(r) for r in incomplete_sorted],
        notable=[_briefing_row(r) for r in notable_sorted],
        insight_bullets=bullets,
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
