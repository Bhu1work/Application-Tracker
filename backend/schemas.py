from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field


class ApplicationBase(BaseModel):
    company_name: Optional[str] = None
    job_title: Optional[str] = None
    status: str = "pending"
    status_date: Optional[datetime] = None
    application_date: Optional[datetime] = None
    source: Optional[str] = None
    location: Optional[str] = None
    work_type: Optional[str] = None
    employment_type: Optional[str] = None
    notes: Optional[str] = None
    raw_snippet: Optional[str] = None
    personal_notes: Optional[str] = None


class ApplicationCreate(ApplicationBase):
    thread_id: str
    llm_parsed: bool = False
    llm_confidence: Optional[float] = None
    is_duplicate: bool = False


class ApplicationUpdate(BaseModel):
    status: Optional[str] = None
    notes: Optional[str] = None
    personal_notes: Optional[str] = None
    archived: Optional[bool] = None
    company_name: Optional[str] = None
    job_title: Optional[str] = None


class ApplicationOut(ApplicationBase):
    id: int
    thread_id: str
    is_duplicate: bool
    manually_updated: bool
    llm_parsed: bool
    llm_confidence: Optional[float]
    archived: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class StatusHistoryOut(BaseModel):
    id: int
    old_status: Optional[str]
    new_status: str
    changed_at: datetime
    change_source: str

    class Config:
        from_attributes = True


class ApplicationDetailOut(ApplicationOut):
    status_history: list[StatusHistoryOut] = []


class PaginatedApplications(BaseModel):
    items: list[ApplicationOut]
    total: int
    page: int
    page_size: int


class MetricsOut(BaseModel):
    total_applications: int
    rejection_rate_pct: float
    response_rate_pct: float
    active_pipeline: int
    applications_this_week: int
    applications_today: int
    avg_days_to_response: Optional[float]


class TimelinePoint(BaseModel):
    date: str
    count: int


class StatusBreakdown(BaseModel):
    status: str
    count: int


class CompanyTop(BaseModel):
    company: str
    count: int


class SourceBreakdown(BaseModel):
    source: str
    count: int


class ResponseRateWeek(BaseModel):
    week_start: str
    response_rate_pct: float


class MatchScoreRequest(BaseModel):
    job_description: str = Field(..., min_length=20)


class MatchScoreOut(BaseModel):
    score: float
    strengths: list[str]
    gaps: list[str]
    recommendation: str


class DailyInsightOut(BaseModel):
    insight: str
    generated_at: Optional[datetime] = None


class AIStatusOut(BaseModel):
    ollama_reachable: bool
    model: str
    llm_enabled: bool


class OllamaModelsOut(BaseModel):
    reachable: bool
    models: list[str]
    detail: Optional[str] = None


class ModelSwitchRequest(BaseModel):
    model: str


class SettingsPatch(BaseModel):
    sync_interval_hours: Optional[int] = None
    sender_domains: Optional[list[str]] = None
    subject_keywords: Optional[list[str]] = None


class SettingsOut(BaseModel):
    sync_interval_hours: int
    sender_domains: list[str]
    subject_keywords: list[str]
    llm_enabled: bool
    ollama_model: str
    last_sync_at: Optional[datetime] = None
    next_sync_at: Optional[datetime] = None
    total_emails_scanned: int
    gmail_connected: bool
    gmail_email: Optional[str] = None
    user_profile_summary: Optional[str] = None


class SyncStatusOut(BaseModel):
    running: bool
    last_sync_started: Optional[datetime] = None
    last_sync_completed: Optional[datetime] = None
    last_success: Optional[bool] = None
    progress_message: Optional[str] = None
    emails_scanned: Optional[int] = None
    new_applications: Optional[int] = None
    status_updates: Optional[int] = None
    next_scheduled_sync: Optional[datetime] = None
    error: Optional[str] = None


class SyncLogOut(BaseModel):
    id: int
    sync_started_at: datetime
    sync_completed_at: Optional[datetime]
    emails_scanned: int
    new_applications: int
    status_updates: int
    success: bool
    errors: Optional[str]

    class Config:
        from_attributes = True


class BriefingRow(BaseModel):
    id: int
    company_name: Optional[str] = None
    job_title: Optional[str] = None
    status: str
    application_date: Optional[str] = None
    status_date: Optional[str] = None
    subtitle: Optional[str] = None
    source: Optional[str] = None
    location: Optional[str] = None
    same_day_rejection: bool = False


class BriefingRoleCount(BaseModel):
    role: str
    count: int


class BriefingStats(BaseModel):
    total_applications: int
    confirmed_rejections: int
    pending_review: int
    pipeline_active: int
    offers: int
    incomplete: int
    applications_per_day_avg: float
    applications_per_day_min: int
    applications_per_day_max: int
    unique_companies: int
    span_days: int


class BriefingOut(BaseModel):
    range_label: str
    date_from: str
    date_to: str
    stats: BriefingStats
    roles: list[BriefingRoleCount]
    applications_by_day: list[TimelinePoint]
    rejected: list[BriefingRow]
    pending: list[BriefingRow]
    pipeline: list[BriefingRow]
    incomplete: list[BriefingRow]
    notable: list[BriefingRow]
    insight_bullets: list[str]
