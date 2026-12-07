"""
Multimodal Proctoring models: ProctoringSession, ProctoringRiskAssessment, ProctoringReview.
Reuses existing Test, TestAttempt, StudentProfile, User, and ProctoringEvent models.
"""
from __future__ import annotations
from datetime import datetime, timezone
from typing import Optional, List
from sqlalchemy import (
    String, Text, Integer, Float, Boolean, DateTime,
    ForeignKey, JSON
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.database import Base


def now_utc():
    return datetime.now(timezone.utc)


class ProctoringSession(Base):
    __tablename__ = "proctoring_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    attempt_id: Mapped[int] = mapped_column(
        ForeignKey("test_attempts.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    test_id: Mapped[int] = mapped_column(
        ForeignKey("tests.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[int] = mapped_column(
        ForeignKey("student_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(30), default="ACTIVE", index=True)  # ACTIVE, COMPLETED, INTERRUPTED

    # Informed consent & accommodations
    consent_given: Mapped[bool] = mapped_column(Boolean, default=False)
    consent_timestamp: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    accommodation_requested: Mapped[bool] = mapped_column(Boolean, default=False)
    accommodation_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Live device & presence state (updated via events/heartbeats)
    camera_status: Mapped[str] = mapped_column(String(30), default="NOT_STARTED")
    mic_status: Mapped[str] = mapped_column(String(30), default="NOT_STARTED")
    face_status: Mapped[str] = mapped_column(String(30), default="UNKNOWN")
    calibration_status: Mapped[str] = mapped_column(String(30), default="NOT_CALIBRATED")  # CALIBRATED, LOW_QUALITY, FAILED, SKIPPED, NOT_CALIBRATED
    calibration_quality: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    gaze_heatmap: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    system_check_metadata: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)

    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_utc)
    ended_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_heartbeat_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_utc)
    latest_event_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    attempt: Mapped["TestAttempt"] = relationship(back_populates="proctoring_session")
    test: Mapped["Test"] = relationship()
    student: Mapped["StudentProfile"] = relationship()
    events: Mapped[List["ProctoringEvent"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )
    risk_assessment: Mapped[Optional["ProctoringRiskAssessment"]] = relationship(
        back_populates="session", uselist=False, cascade="all, delete-orphan"
    )


class ProctoringRiskAssessment(Base):
    __tablename__ = "proctoring_risk_assessments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("proctoring_sessions.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    attempt_id: Mapped[int] = mapped_column(
        ForeignKey("test_attempts.id", ondelete="CASCADE"), nullable=False, index=True
    )
    risk_score: Mapped[float] = mapped_column(Float, default=0.0)  # 0-100 review-priority indicator
    risk_level: Mapped[str] = mapped_column(String(20), default="LOW", index=True)  # LOW, MEDIUM, HIGH
    signal_breakdown: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    contributing_factors: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    total_events: Mapped[int] = mapped_column(Integer, default=0)
    flagged_events: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_utc, onupdate=now_utc)

    # Relationships
    session: Mapped["ProctoringSession"] = relationship(back_populates="risk_assessment")


class ProctoringReview(Base):
    __tablename__ = "proctoring_reviews"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    event_id: Mapped[int] = mapped_column(
        ForeignKey("proctoring_events.id", ondelete="CASCADE"), nullable=False, index=True
    )
    session_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("proctoring_sessions.id", ondelete="CASCADE"), nullable=True, index=True
    )
    reviewer_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    status: Mapped[str] = mapped_column(String(30), nullable=False)  # REVIEWED, INVESTIGATING, RESOLVED, DISMISSED
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reviewed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now_utc)

    # Relationships
    event: Mapped["ProctoringEvent"] = relationship(back_populates="reviews")
    reviewer: Mapped["User"] = relationship()
