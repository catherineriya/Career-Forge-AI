"""
Pydantic schemas for Multimodal Proctoring Sessions, Events, Risk Analysis, and Trainer Reviews.
"""
from __future__ import annotations
from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, ConfigDict, Field


class ProctoringSessionStart(BaseModel):
    attempt_id: int
    consent_given: bool = Field(..., description="Student explicit informed consent is required")
    camera_status: str = Field(default="ACTIVE", max_length=30)
    mic_status: str = Field(default="ACTIVE", max_length=30)
    accommodation_requested: bool = False
    accommodation_notes: Optional[str] = Field(default=None, max_length=1000)
    system_check_metadata: Optional[Dict[str, Any]] = None


class ProctoringSessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    attempt_id: int
    test_id: int
    student_id: int
    status: str
    consent_given: bool
    consent_timestamp: Optional[datetime] = None
    accommodation_requested: bool
    accommodation_notes: Optional[str] = None
    camera_status: str
    mic_status: str
    face_status: str
    calibration_status: str = "NOT_CALIBRATED"
    calibration_quality: Optional[float] = None
    gaze_heatmap: Optional[Dict[str, Any]] = None
    started_at: datetime
    ended_at: Optional[datetime] = None
    last_heartbeat_at: datetime
    latest_event_at: Optional[datetime] = None


class ProctoringSessionEnd(BaseModel):
    reason: Optional[str] = Field(default="ASSESSMENT_COMPLETED", max_length=100)
    camera_status: Optional[str] = Field(default="STOPPED", max_length=30)
    mic_status: Optional[str] = Field(default="STOPPED", max_length=30)


class ProctoringHeartbeat(BaseModel):
    camera_status: Optional[str] = Field(default=None, max_length=30)
    mic_status: Optional[str] = Field(default=None, max_length=30)
    face_status: Optional[str] = Field(default=None, max_length=30)


class GazeSummaryUpdate(BaseModel):
    calibration_status: Optional[str] = Field(default=None, max_length=30)
    calibration_quality: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    total_valid_tracking_seconds: float = Field(default=0.0, ge=0.0)
    gaze_change_count: int = Field(default=0, ge=0)
    sustained_deviation_count: int = Field(default=0, ge=0)
    zones: Dict[str, Dict[str, Any]] = Field(default_factory=dict)


class MultimodalEventItem(BaseModel):
    client_event_id: Optional[str] = Field(default=None, max_length=100)
    event_type: str = Field(..., min_length=2, max_length=100)
    category: str = Field(default="BROWSER", max_length=40)  # FACE, GAZE, HEAD_POSE, AUDIO, BROWSER, SYSTEM
    severity: str = Field(default="LOW", max_length=20)      # LOW, MEDIUM, HIGH
    duration_seconds: float = Field(default=0.0, ge=0.0, le=36000.0)
    confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    description: Optional[str] = Field(default=None, max_length=500)
    event_metadata: Optional[Dict[str, Any]] = None
    occurred_at: Optional[datetime] = None


class ProctoringBatchEventsIn(BaseModel):
    events: List[MultimodalEventItem] = Field(..., min_length=1, max_length=50)
    camera_status: Optional[str] = Field(default=None, max_length=30)
    mic_status: Optional[str] = Field(default=None, max_length=30)
    face_status: Optional[str] = Field(default=None, max_length=30)


class ProctoringEventDetailOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    attempt_id: int
    session_id: Optional[int] = None
    event_type: str
    category: str
    severity: str
    duration_seconds: float
    confidence: Optional[float] = None
    review_status: str
    description: Optional[str] = None
    event_metadata: Optional[Dict[str, Any]] = None
    occurred_at: datetime


class ProctoringRiskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    session_id: int
    attempt_id: int
    risk_score: float
    risk_level: str
    review_priority_label: str = "Low Review Priority"
    signal_breakdown: Dict[str, Any]
    contributing_factors: List[str]
    total_events: int
    flagged_events: int
    updated_at: datetime


class ProctoringReviewCreate(BaseModel):
    status: str = Field(..., pattern="^(REVIEWED|INVESTIGATING|RESOLVED|DISMISSED)$")
    notes: Optional[str] = Field(default=None, max_length=1500)


class ProctoringReviewOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    event_id: int
    session_id: Optional[int] = None
    reviewer_id: int
    reviewer_name: Optional[str] = None
    status: str
    notes: Optional[str] = None
    reviewed_at: datetime
