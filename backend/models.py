from datetime import datetime

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from database import Base


class OAuthCredential(Base):
    __tablename__ = "oauth_credentials"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(320), nullable=True)
    access_token_encrypted = Column(Text, nullable=False)
    refresh_token_encrypted = Column(Text, nullable=True)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.utcnow(), onupdate=lambda: datetime.utcnow())


class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    thread_id = Column(String(128), unique=True, nullable=False, index=True)
    company_name = Column(String(512), nullable=True)
    job_title = Column(String(512), nullable=True)
    status = Column(String(64), nullable=False, default="pending")
    status_date = Column(DateTime(timezone=True), nullable=True)
    application_date = Column(DateTime(timezone=True), nullable=True)
    source = Column(String(128), nullable=True)
    location = Column(String(256), nullable=True)
    work_type = Column(String(64), nullable=True)
    employment_type = Column(String(64), nullable=True)
    notes = Column(Text, nullable=True)
    raw_snippet = Column(Text, nullable=True)
    is_duplicate = Column(Boolean, default=False)
    manually_updated = Column(Boolean, default=False)
    llm_parsed = Column(Boolean, default=False)
    llm_confidence = Column(Float, nullable=True)
    archived = Column(Boolean, default=False)
    personal_notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.utcnow())
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.utcnow(), onupdate=lambda: datetime.utcnow())

    status_history = relationship("StatusHistory", back_populates="application", cascade="all, delete-orphan")


class StatusHistory(Base):
    __tablename__ = "status_history"

    id = Column(Integer, primary_key=True, index=True)
    application_id = Column(Integer, ForeignKey("applications.id", ondelete="CASCADE"), nullable=False)
    old_status = Column(String(64), nullable=True)
    new_status = Column(String(64), nullable=False)
    changed_at = Column(DateTime(timezone=True), default=lambda: datetime.utcnow())
    change_source = Column(String(32), nullable=False, default="auto")

    application = relationship("Application", back_populates="status_history")


class SyncLog(Base):
    __tablename__ = "sync_log"

    id = Column(Integer, primary_key=True, index=True)
    sync_started_at = Column(DateTime(timezone=True), nullable=False)
    sync_completed_at = Column(DateTime(timezone=True), nullable=True)
    emails_scanned = Column(Integer, default=0)
    new_applications = Column(Integer, default=0)
    status_updates = Column(Integer, default=0)
    errors = Column(Text, nullable=True)
    success = Column(Boolean, default=True)
    progress_message = Column(Text, nullable=True)


class Setting(Base):
    __tablename__ = "settings"

    key = Column(String(128), primary_key=True)
    value = Column(Text, nullable=True)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.utcnow(), onupdate=lambda: datetime.utcnow())
