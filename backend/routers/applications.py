from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from database import get_db
from models import Application, StatusHistory
from schemas import ApplicationDetailOut, ApplicationOut, ApplicationUpdate, PaginatedApplications, StatusHistoryOut
from utils.helpers import infer_role_bucket

router = APIRouter(prefix="/api/applications", tags=["applications"])


@router.get("", response_model=PaginatedApplications)
def list_applications(
    db: Session = Depends(get_db),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=200),
    status: Optional[str] = Query(None, description="Comma-separated statuses"),
    source: Optional[str] = Query(None),
    work_type: Optional[str] = Query(None),
    role_type: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    include_archived: bool = Query(False),
):
    q = db.query(Application)
    if not include_archived:
        q = q.filter(Application.archived.is_(False))
    if status:
        parts = [s.strip() for s in status.split(",") if s.strip()]
        if parts:
            q = q.filter(Application.status.in_(parts))
    if source:
        q = q.filter(Application.source == source)
    if work_type:
        q = q.filter(Application.work_type == work_type)
    if search:
        like = f"%{search}%"
        q = q.filter(or_(Application.company_name.ilike(like), Application.job_title.ilike(like)))
    if date_from:
        try:
            df = datetime.fromisoformat(date_from.replace("Z", "+00:00"))
            q = q.filter(Application.application_date >= df)
        except ValueError:
            pass
    if date_to:
        try:
            dt = datetime.fromisoformat(date_to.replace("Z", "+00:00"))
            q = q.filter(Application.application_date <= dt)
        except ValueError:
            pass

    rows = q.order_by(Application.updated_at.desc()).all()
    if role_type:
        rows = [r for r in rows if infer_role_bucket(r.job_title) == role_type]

    total = len(rows)
    start = (page - 1) * page_size
    chunk = rows[start : start + page_size]
    return PaginatedApplications(
        items=[ApplicationOut.model_validate(r) for r in chunk],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{app_id}", response_model=ApplicationDetailOut)
def get_application(app_id: int, db: Session = Depends(get_db)):
    row = db.query(Application).filter(Application.id == app_id).first()
    if not row:
        raise HTTPException(404, "Not found")
    hist = (
        db.query(StatusHistory)
        .filter(StatusHistory.application_id == app_id)
        .order_by(StatusHistory.changed_at.asc())
        .all()
    )
    base = ApplicationOut.model_validate(row).model_dump()
    base["status_history"] = [StatusHistoryOut.model_validate(h).model_dump() for h in hist]
    return ApplicationDetailOut.model_validate(base)


@router.patch("/{app_id}", response_model=ApplicationOut)
def patch_application(app_id: int, body: ApplicationUpdate, db: Session = Depends(get_db)):
    row = db.query(Application).filter(Application.id == app_id).first()
    if not row:
        raise HTTPException(404, "Not found")
    old_status = row.status
    data = body.model_dump(exclude_unset=True)
    if "status" in data and data["status"]:
        row.status = data["status"]
        row.manually_updated = True
        if data["status"] != old_status:
            db.add(
                StatusHistory(
                    application_id=row.id,
                    old_status=old_status,
                    new_status=data["status"],
                    change_source="manual",
                )
            )
    if "notes" in data:
        row.notes = data["notes"]
        row.manually_updated = True
    if "personal_notes" in data:
        row.personal_notes = data["personal_notes"]
    if "archived" in data and data["archived"] is not None:
        row.archived = data["archived"]
    if "company_name" in data:
        row.company_name = data["company_name"]
    if "job_title" in data:
        row.job_title = data["job_title"]
    db.commit()
    db.refresh(row)
    return ApplicationOut.model_validate(row)


@router.delete("/{app_id}")
def delete_application(app_id: int, db: Session = Depends(get_db)):
    row = db.query(Application).filter(Application.id == app_id).first()
    if not row:
        raise HTTPException(404, "Not found")
    db.delete(row)
    db.commit()
    return {"ok": True}
