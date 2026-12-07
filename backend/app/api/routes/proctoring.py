"""
Multimodal Proctoring & Anti-Malpractice API Routes + Authenticated WebSockets.

Handles:
- Legacy /proctoring/event & /proctoring/attempts/{attempt_id}/summary (backward compatible)
- Session lifecycle: /sessions/start, /sessions/{id}/events, /sessions/{id}/heartbeat, /sessions/{id}/end
- Trainer monitoring: /assessments, /assessments/{id}/overview, /assessments/{id}/live
- Session diagnostics & review: /sessions/{id}/events, /sessions/{id}/risk, /events/{id}/review
- Real-time trainer WebSocket: /ws/trainer/{assessment_id}
"""
from datetime import datetime, timezone
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from sqlalchemy.orm import selectinload
import logging

from app.db.database import get_db, AsyncSessionLocal
from app.api.deps import get_student_profile, get_trainer_profile
from app.core.security import decode_token
from app.models.user import StudentProfile, TrainerProfile, User, UserRole, Batch, BatchMembership
from app.models.test import TestAttempt, ProctoringEvent, AttemptStatus, Test
from app.models.proctoring import ProctoringSession, ProctoringRiskAssessment, ProctoringReview
from app.schemas.test import ProctoringEventCreate
from app.schemas.proctoring import (
    ProctoringSessionStart,
    ProctoringSessionOut,
    ProctoringSessionEnd,
    ProctoringHeartbeat,
    GazeSummaryUpdate,
    ProctoringBatchEventsIn,
    MultimodalEventItem,
    ProctoringEventDetailOut,
    ProctoringRiskOut,
    ProctoringReviewCreate,
    ProctoringReviewOut,
)
from app.services.proctoring_engine import (
    ingest_proctoring_events,
    update_session_risk_assessment,
    compute_multimodal_risk,
    INFORMATIONAL_EVENTS,
)
from app.services.ws_manager import ws_manager

router = APIRouter(prefix="/proctoring", tags=["Proctoring"])
logger = logging.getLogger(__name__)


def now_utc():
    return datetime.now(timezone.utc)


def calculate_malpractice_risk(events: List[ProctoringEvent]) -> Dict[str, Any]:
    """
    Backward-compatible risk summary helper used by trainer.py and /attempts/{attempt_id}/summary.
    """
    mm = compute_multimodal_risk(events)
    event_counts = {
        "tab_switch": 0,
        "window_blur": 0,
        "fullscreen_exit": 0,
        "clipboard_copy": 0,
        "clipboard_paste": 0,
        "face_signals": mm["signal_breakdown"].get("FACE", {}).get("count", 0),
        "gaze_signals": mm["signal_breakdown"].get("GAZE", {}).get("count", 0),
        "head_pose_signals": mm["signal_breakdown"].get("HEAD_POSE", {}).get("count", 0),
        "audio_signals": mm["signal_breakdown"].get("AUDIO", {}).get("count", 0),
        "other": 0,
    }
    for ev in events:
        etype = ev.event_type.lower()
        if "tab" in etype or "visibility" in etype:
            event_counts["tab_switch"] += 1
        elif "blur" in etype or "focus" in etype:
            event_counts["window_blur"] += 1
        elif "fullscreen" in etype:
            event_counts["fullscreen_exit"] += 1
        elif "copy" in etype:
            event_counts["clipboard_copy"] += 1
        elif "paste" in etype:
            event_counts["clipboard_paste"] += 1
        elif (ev.category or "BROWSER").upper() == "BROWSER":
            event_counts["other"] += 1

    return {
        "total_violations": mm["flagged_events"],
        "risk_level": mm["risk_level"],
        "weighted_severity_score": mm["risk_score"],
        "breakdown": event_counts,
        "contributing_factors": mm["contributing_factors"],
    }


async def _verify_trainer_assessment_access(
    db: AsyncSession, trainer_user_id: int, role: UserRole, assessment_id: int
) -> Test:
    res = await db.execute(select(Test).where(Test.id == assessment_id))
    test = res.scalar_one_or_none()
    if not test:
        raise HTTPException(status_code=404, detail="Assessment not found")
    if role == UserRole.ADMIN:
        return test
    if test.created_by == trainer_user_id:
        return test
    # Also allow if test belongs to a batch managed by this trainer
    if test.batch_id:
        tp_res = await db.execute(select(TrainerProfile).where(TrainerProfile.user_id == trainer_user_id))
        tp = tp_res.scalar_one_or_none()
        if tp:
            from app.models.user import Batch
            b_res = await db.execute(
                select(Batch).where(Batch.id == test.batch_id, Batch.trainer_id == tp.id)
            )
            if b_res.scalar_one_or_none():
                return test
    raise HTTPException(status_code=403, detail="Not authorized to monitor this assessment")


async def _broadcast_session_update(
    db: AsyncSession,
    session: ProctoringSession,
    risk: Optional[ProctoringRiskAssessment],
    latest_event: Optional[ProctoringEvent] = None,
    event_action: str = "SESSION_UPDATE",
) -> None:
    try:
        st_res = await db.execute(
            select(StudentProfile)
            .where(StudentProfile.id == session.student_id)
            .options(selectinload(StudentProfile.user))
        )
        sp = st_res.scalar_one_or_none()
        student_name = sp.user.full_name if sp and sp.user else f"Student #{session.student_id}"

        payload = {
            "type": event_action,
            "assessment_id": session.test_id,
            "session": {
                "session_id": session.id,
                "attempt_id": session.attempt_id,
                "student_id": session.student_id,
                "student_name": student_name,
                "status": session.status,
                "camera_status": session.camera_status,
                "mic_status": session.mic_status,
                "face_status": session.face_status,
                "last_heartbeat_at": session.last_heartbeat_at.isoformat() if session.last_heartbeat_at else None,
                "latest_event_at": session.latest_event_at.isoformat() if session.latest_event_at else None,
            },
            "risk": {
                "risk_score": risk.risk_score if risk else 0.0,
                "risk_level": risk.risk_level if risk else "LOW",
                "flagged_events": risk.flagged_events if risk else 0,
                "total_events": risk.total_events if risk else 0,
            },
        }
        if latest_event:
            payload["latest_event"] = {
                "id": latest_event.id,
                "event_type": latest_event.event_type,
                "category": latest_event.category,
                "severity": latest_event.severity,
                "duration_seconds": latest_event.duration_seconds,
                "confidence": latest_event.confidence,
                "description": latest_event.description,
                "occurred_at": latest_event.occurred_at.isoformat(),
            }
        await ws_manager.broadcast_to_assessment(session.test_id, payload)
    except Exception as e:
        logger.warning("Failed to broadcast WS update: %s", e)


# ─────────────────────────── Student Session Endpoints ───────────────────────────

@router.post("/sessions/start", response_model=ProctoringSessionOut)
async def start_proctoring_session(
    payload: ProctoringSessionStart,
    profile: StudentProfile = Depends(get_student_profile),
    db: AsyncSession = Depends(get_db),
):
    if not payload.consent_given:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit informed consent is required before starting proctored monitoring.",
        )

    att_res = await db.execute(
        select(TestAttempt)
        .where(TestAttempt.id == payload.attempt_id)
        .where(TestAttempt.student_id == profile.id)
    )
    attempt = att_res.scalar_one_or_none()
    if not attempt:
        raise HTTPException(status_code=404, detail="Test attempt not found or unauthorized")

    # Check if session already exists (idempotent resume on page reload)
    sess_res = await db.execute(
        select(ProctoringSession).where(ProctoringSession.attempt_id == attempt.id)
    )
    session = sess_res.scalar_one_or_none()
    now = now_utc()

    if not session:
        session = ProctoringSession(
            attempt_id=attempt.id,
            test_id=attempt.test_id,
            student_id=profile.id,
            status="ACTIVE",
            consent_given=True,
            consent_timestamp=now,
            accommodation_requested=payload.accommodation_requested,
            accommodation_notes=payload.accommodation_notes,
            camera_status=payload.camera_status.upper(),
            mic_status=payload.mic_status.upper(),
            face_status="UNKNOWN",
            system_check_metadata=payload.system_check_metadata,
            started_at=now,
            last_heartbeat_at=now,
        )
        db.add(session)
        await db.flush()
    else:
        session.status = "ACTIVE"
        session.camera_status = payload.camera_status.upper()
        session.mic_status = payload.mic_status.upper()
        session.last_heartbeat_at = now
        if payload.accommodation_requested:
            session.accommodation_requested = True
            session.accommodation_notes = payload.accommodation_notes or session.accommodation_notes

    risk = await update_session_risk_assessment(db, session)
    await db.commit()
    await db.refresh(session)

    await _broadcast_session_update(db, session, risk, event_action="SESSION_STARTED")
    return session


@router.post("/sessions/{session_id}/events")
async def ingest_session_events(
    session_id: int,
    payload: ProctoringBatchEventsIn,
    profile: StudentProfile = Depends(get_student_profile),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(ProctoringSession)
        .where(ProctoringSession.id == session_id)
        .where(ProctoringSession.student_id == profile.id)
    )
    session = res.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Proctoring session not found or unauthorized")
    if session.status == "COMPLETED":
        return {"ingested": 0, "deduplicated": 0, "status": "COMPLETED"}

    if payload.camera_status:
        session.camera_status = payload.camera_status.upper()
    if payload.mic_status:
        session.mic_status = payload.mic_status.upper()
    if payload.face_status:
        session.face_status = payload.face_status.upper()

    persisted, deduped = await ingest_proctoring_events(db, session, payload.events)
    risk = await update_session_risk_assessment(db, session)
    await db.commit()

    latest_ev = persisted[-1] if persisted else None
    await _broadcast_session_update(db, session, risk, latest_event=latest_ev, event_action="EVENT_INGESTED")

    return {
        "ingested": len(persisted),
        "deduplicated": deduped,
        "risk_score": risk.risk_score,
        "risk_level": risk.risk_level,
    }


@router.post("/sessions/{session_id}/heartbeat")
async def session_heartbeat(
    session_id: int,
    payload: ProctoringHeartbeat,
    profile: StudentProfile = Depends(get_student_profile),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(ProctoringSession)
        .where(ProctoringSession.id == session_id)
        .where(ProctoringSession.student_id == profile.id)
    )
    session = res.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Proctoring session not found or unauthorized")

    if payload.camera_status:
        session.camera_status = payload.camera_status.upper()
    if payload.mic_status:
        session.mic_status = payload.mic_status.upper()
    if payload.face_status:
        session.face_status = payload.face_status.upper()
    session.last_heartbeat_at = now_utc()
    await db.commit()

    ra_res = await db.execute(
        select(ProctoringRiskAssessment).where(ProctoringRiskAssessment.session_id == session.id)
    )
    risk = ra_res.scalar_one_or_none()
    await _broadcast_session_update(db, session, risk, event_action="HEARTBEAT")
    return {"ok": True, "last_heartbeat_at": session.last_heartbeat_at}


@router.post("/sessions/{session_id}/gaze-summary")
async def update_session_gaze_summary(
    session_id: int,
    payload: GazeSummaryUpdate,
    profile: StudentProfile = Depends(get_student_profile),
    db: AsyncSession = Depends(get_db),
):
    """Stores summarized 9-zone gaze distribution & calibration metadata (no raw media)."""
    res = await db.execute(
        select(ProctoringSession)
        .where(ProctoringSession.id == session_id)
        .where(ProctoringSession.student_id == profile.id)
    )
    session = res.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Proctoring session not found or unauthorized")

    if payload.calibration_status:
        session.calibration_status = payload.calibration_status.upper()
    if payload.calibration_quality is not None:
        session.calibration_quality = round(float(payload.calibration_quality), 3)

    session.gaze_heatmap = {
        "total_valid_tracking_seconds": round(payload.total_valid_tracking_seconds, 1),
        "gaze_change_count": payload.gaze_change_count,
        "sustained_deviation_count": payload.sustained_deviation_count,
        "zones": payload.zones,
        "updated_at": now_utc().isoformat(),
    }
    session.last_heartbeat_at = now_utc()
    await db.commit()
    return {"ok": True, "calibration_status": session.calibration_status}


@router.post("/sessions/{session_id}/end", response_model=ProctoringSessionOut)
async def end_proctoring_session(
    session_id: int,
    payload: ProctoringSessionEnd = ProctoringSessionEnd(),
    profile: StudentProfile = Depends(get_student_profile),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(ProctoringSession)
        .where(ProctoringSession.id == session_id)
        .where(ProctoringSession.student_id == profile.id)
    )
    session = res.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Proctoring session not found or unauthorized")

    session.status = "COMPLETED"
    session.ended_at = now_utc()
    if payload.camera_status:
        session.camera_status = payload.camera_status.upper()
    if payload.mic_status:
        session.mic_status = payload.mic_status.upper()

    risk = await update_session_risk_assessment(db, session)
    await db.commit()
    await db.refresh(session)

    await _broadcast_session_update(db, session, risk, event_action="SESSION_ENDED")
    return session


# ─────────────────────── Legacy Backward-Compatible Endpoints ───────────────────────

@router.post("/event")
async def log_proctoring_event(
    payload: ProctoringEventCreate,
    profile: StudentProfile = Depends(get_student_profile),
    db: AsyncSession = Depends(get_db),
):
    """
    Records an anti-malpractice event from the browser during a test.
    Automatically attaches to an active ProctoringSession if one exists.
    """
    result = await db.execute(
        select(TestAttempt)
        .where(TestAttempt.id == payload.attempt_id)
        .where(TestAttempt.student_id == profile.id)
        .where(TestAttempt.status == AttemptStatus.IN_PROGRESS)
    )
    attempt = result.scalar_one_or_none()
    if not attempt:
        raise HTTPException(status_code=404, detail="Active test attempt not found or unauthorized")

    sess_res = await db.execute(
        select(ProctoringSession).where(ProctoringSession.attempt_id == attempt.id)
    )
    session = sess_res.scalar_one_or_none()

    if session:
        item = MultimodalEventItem(
            event_type=payload.event_type,
            category="BROWSER",
            severity=payload.severity or "LOW",
            description=payload.description,
            event_metadata=payload.event_metadata,
        )
        persisted, _ = await ingest_proctoring_events(db, session, [item])
        risk = await update_session_risk_assessment(db, session)
        await db.commit()
        await _broadcast_session_update(
            db, session, risk, latest_event=persisted[-1] if persisted else None, event_action="EVENT_INGESTED"
        )
        return {"recorded": True, "session_id": session.id}

    event = ProctoringEvent(
        attempt_id=payload.attempt_id,
        event_type=payload.event_type,
        category="BROWSER",
        severity=payload.severity or "LOW",
        description=payload.description,
        event_metadata=payload.event_metadata,
        occurred_at=now_utc(),
    )
    db.add(event)
    await db.commit()
    return {"recorded": True}


@router.get("/attempts/{attempt_id}/summary")
async def get_attempt_malpractice_summary(
    attempt_id: int,
    profile: StudentProfile = Depends(get_student_profile),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(TestAttempt)
        .where(TestAttempt.id == attempt_id)
        .where(TestAttempt.student_id == profile.id)
        .options(selectinload(TestAttempt.proctoring_events))
    )
    attempt = res.scalar_one_or_none()
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found or unauthorized")

    summary = calculate_malpractice_risk(attempt.proctoring_events)
    return {
        "attempt_id": attempt.id,
        "test_id": attempt.test_id,
        "summary": summary,
        "events": [
            {
                "id": ev.id,
                "event_type": ev.event_type,
                "category": ev.category,
                "severity": ev.severity,
                "duration_seconds": ev.duration_seconds,
                "confidence": ev.confidence,
                "description": ev.description,
                "occurred_at": ev.occurred_at,
            }
            for ev in sorted(attempt.proctoring_events, key=lambda x: x.occurred_at)
        ],
    }


# ─────────────────────── Trainer Monitoring & Review Endpoints ───────────────────────

@router.get("/assessments")
async def list_trainer_proctored_assessments(
    profile: TrainerProfile = Depends(get_trainer_profile),
    db: AsyncSession = Depends(get_db),
):
    """Lists assessments accessible to the trainer with live proctoring counts."""
    user_res = await db.execute(select(User).where(User.id == profile.user_id))
    user = user_res.scalar_one()

    query = select(Test).order_by(Test.created_at.desc())
    if user.role != UserRole.ADMIN:
        b_res = await db.execute(select(Batch.id).where(Batch.trainer_id == profile.id))
        trainer_batch_ids = [b for b in b_res.scalars().all()]
        if trainer_batch_ids:
            query = query.where(or_(Test.created_by == profile.user_id, Test.batch_id.in_(trainer_batch_ids)))
        else:
            query = query.where(Test.created_by == profile.user_id)
    tests = list((await db.execute(query)).scalars().all())

    out = []
    for t in tests:
        sess_res = await db.execute(
            select(ProctoringSession)
            .where(ProctoringSession.test_id == t.id)
            .options(selectinload(ProctoringSession.risk_assessment))
        )
        sessions = list(sess_res.scalars().all())
        att_cnt = (
            await db.execute(select(func.count(TestAttempt.id)).where(TestAttempt.test_id == t.id))
        ).scalar() or 0
        out.append({
            "id": t.id,
            "title": t.title,
            "test_type": t.test_type.value,
            "status": t.status.value,
            "duration_minutes": t.duration_minutes,
            "total_attempts": att_cnt,
            "proctored_sessions": len(sessions),
            "active_sessions": sum(1 for s in sessions if s.status == "ACTIVE"),
            "high_risk_count": sum(
                1 for s in sessions if s.risk_assessment and s.risk_assessment.risk_level == "HIGH"
            ),
        })
    return out


@router.get("/assessments/{assessment_id}/overview")
async def get_assessment_proctoring_overview(
    assessment_id: int,
    profile: TrainerProfile = Depends(get_trainer_profile),
    db: AsyncSession = Depends(get_db),
):
    user_res = await db.execute(select(User).where(User.id == profile.user_id))
    user = user_res.scalar_one()
    test = await _verify_trainer_assessment_access(db, profile.user_id, user.role, assessment_id)

    total_registered = 0
    if test.batch_id:
        total_registered = (
            await db.execute(
                select(func.count(BatchMembership.id))
                .where(BatchMembership.batch_id == test.batch_id, BatchMembership.is_active == True)
            )
        ).scalar() or 0

    att_res = await db.execute(select(TestAttempt).where(TestAttempt.test_id == assessment_id))
    attempts = list(att_res.scalars().all())
    if total_registered == 0:
        total_registered = len(attempts)

    sess_res = await db.execute(
        select(ProctoringSession)
        .where(ProctoringSession.test_id == assessment_id)
        .options(selectinload(ProctoringSession.risk_assessment))
    )
    sessions = list(sess_res.scalars().all())

    active_students = sum(
        1 for a in attempts if a.status == AttemptStatus.IN_PROGRESS
    )
    completed_assessments = sum(
        1 for a in attempts if a.status in (AttemptStatus.SUBMITTED, AttemptStatus.GRADED, AttemptStatus.TIMED_OUT)
    )
    students_requiring_review = sum(
        1 for s in sessions
        if s.risk_assessment and s.risk_assessment.risk_level in ("MEDIUM", "HIGH")
    )
    flagged_event_count = sum(
        s.risk_assessment.flagged_events if s.risk_assessment else 0
        for s in sessions
    )

    return {
        "assessment_id": test.id,
        "examination_name": test.title,
        "test_type": test.test_type.value,
        "duration_minutes": test.duration_minutes,
        "total_registered_students": total_registered,
        "active_students": active_students,
        "completed_assessments": completed_assessments,
        "proctored_sessions_count": len(sessions),
        "students_requiring_review": students_requiring_review,
        "flagged_event_count": flagged_event_count,
    }


@router.get("/assessments/{assessment_id}/live")
async def get_assessment_live_monitoring(
    assessment_id: int,
    profile: TrainerProfile = Depends(get_trainer_profile),
    db: AsyncSession = Depends(get_db),
):
    user_res = await db.execute(select(User).where(User.id == profile.user_id))
    user = user_res.scalar_one()
    await _verify_trainer_assessment_access(db, profile.user_id, user.role, assessment_id)

    sess_res = await db.execute(
        select(ProctoringSession)
        .where(ProctoringSession.test_id == assessment_id)
        .options(
            selectinload(ProctoringSession.student).selectinload(StudentProfile.user),
            selectinload(ProctoringSession.attempt),
            selectinload(ProctoringSession.risk_assessment),
            selectinload(ProctoringSession.events),
        )
        .order_by(ProctoringSession.last_heartbeat_at.desc())
    )
    sessions = list(sess_res.scalars().all())

    rows = []
    for s in sessions:
        student_name = s.student.user.full_name if s.student and s.student.user else f"Student #{s.student_id}"
        student_email = s.student.user.email if s.student and s.student.user else ""
        non_info = [
            e for e in sorted(s.events, key=lambda x: x.occurred_at, reverse=True)
            if e.event_type.upper() not in INFORMATIONAL_EVENTS
        ]
        latest = non_info[0] if non_info else (
            sorted(s.events, key=lambda x: x.occurred_at, reverse=True)[0] if s.events else None
        )
        risk = s.risk_assessment
        pending_reviews = sum(
            1 for e in s.events
            if e.review_status == "PENDING" and e.event_type.upper() not in INFORMATIONAL_EVENTS
        )
        time_taken_seconds = None
        if s.attempt and s.attempt.started_at and s.attempt.submitted_at:
            time_taken_seconds = max(0, int((s.attempt.submitted_at - s.attempt.started_at).total_seconds()))

        rows.append({
            "session_id": s.id,
            "attempt_id": s.attempt_id,
            "student_id": s.student_id,
            "roll_number": f"STU-{s.student_id:04d}",
            "student_name": student_name,
            "student_email": student_email,
            "assessment_status": s.attempt.status.value if s.attempt else s.status,
            "score": s.attempt.score if s.attempt else None,
            "max_score": s.attempt.max_score if s.attempt else None,
            "percentage": s.attempt.percentage if s.attempt else None,
            "submitted_at": s.attempt.submitted_at if s.attempt else None,
            "time_taken_seconds": time_taken_seconds,
            "session_status": s.status,
            "camera_status": s.camera_status,
            "mic_status": s.mic_status,
            "face_status": s.face_status,
            "calibration_status": s.calibration_status,
            "calibration_quality": s.calibration_quality,
            "gaze_heatmap": s.gaze_heatmap,
            "accommodation_requested": s.accommodation_requested,
            "accommodation_notes": s.accommodation_notes,
            "latest_event": {
                "id": latest.id,
                "event_type": latest.event_type,
                "category": latest.category,
                "severity": latest.severity,
                "occurred_at": latest.occurred_at,
                "description": latest.description,
            } if latest else None,
            "risk_score": risk.risk_score if risk else 0.0,
            "risk_level": risk.risk_level if risk else "LOW",
            "flagged_events": risk.flagged_events if risk else 0,
            "pending_reviews": pending_reviews,
            "review_status": "PENDING" if pending_reviews > 0 else ("REVIEWED" if non_info else "CLEAR"),
            "last_activity_at": s.last_heartbeat_at,
        })

    # Sort highest risk first, then active status
    priority_order = {"HIGH": 0, "MEDIUM": 1, "LOW": 2}
    rows.sort(key=lambda r: (priority_order.get(r["risk_level"], 3), -r["risk_score"]))
    return {"assessment_id": assessment_id, "students": rows}


@router.get("/sessions/{session_id}/events", response_model=List[ProctoringEventDetailOut])
async def get_session_events(
    session_id: int,
    category: Optional[str] = None,
    severity: Optional[str] = None,
    review_status: Optional[str] = None,
    include_informational: bool = False,
    profile: TrainerProfile = Depends(get_trainer_profile),
    db: AsyncSession = Depends(get_db),
):
    sess_res = await db.execute(select(ProctoringSession).where(ProctoringSession.id == session_id))
    session = sess_res.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Proctoring session not found")

    user_res = await db.execute(select(User).where(User.id == profile.user_id))
    user = user_res.scalar_one()
    await _verify_trainer_assessment_access(db, profile.user_id, user.role, session.test_id)

    query = select(ProctoringEvent).where(ProctoringEvent.session_id == session_id)
    if category and category.upper() != "ALL":
        query = query.where(ProctoringEvent.category == category.upper())
    if severity and severity.upper() != "ALL":
        query = query.where(ProctoringEvent.severity == severity.upper())
    if review_status and review_status.upper() != "ALL":
        query = query.where(ProctoringEvent.review_status == review_status.upper())

    events = list((await db.execute(query.order_by(ProctoringEvent.occurred_at.desc()))).scalars().all())
    if not include_informational:
        events = [e for e in events if e.event_type.upper() not in INFORMATIONAL_EVENTS]
    return events


@router.get("/sessions/{session_id}/risk", response_model=ProctoringRiskOut)
async def get_session_risk(
    session_id: int,
    profile: TrainerProfile = Depends(get_trainer_profile),
    db: AsyncSession = Depends(get_db),
):
    sess_res = await db.execute(select(ProctoringSession).where(ProctoringSession.id == session_id))
    session = sess_res.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Proctoring session not found")

    user_res = await db.execute(select(User).where(User.id == profile.user_id))
    user = user_res.scalar_one()
    await _verify_trainer_assessment_access(db, profile.user_id, user.role, session.test_id)

    ra = await update_session_risk_assessment(db, session)
    await db.commit()

    labels = {
        "LOW": "Low Review Priority",
        "MEDIUM": "Medium Review Priority",
        "HIGH": "High Review Priority",
    }
    return ProctoringRiskOut(
        session_id=ra.session_id,
        attempt_id=ra.attempt_id,
        risk_score=ra.risk_score,
        risk_level=ra.risk_level,
        review_priority_label=labels.get(ra.risk_level, "Low Review Priority"),
        signal_breakdown=ra.signal_breakdown or {},
        contributing_factors=ra.contributing_factors or [],
        total_events=ra.total_events,
        flagged_events=ra.flagged_events,
        updated_at=ra.updated_at,
    )


@router.post("/events/{event_id}/review", response_model=ProctoringReviewOut)
async def review_proctoring_event(
    event_id: int,
    payload: ProctoringReviewCreate,
    profile: TrainerProfile = Depends(get_trainer_profile),
    db: AsyncSession = Depends(get_db),
):
    ev_res = await db.execute(
        select(ProctoringEvent)
        .where(ProctoringEvent.id == event_id)
        .options(selectinload(ProctoringEvent.attempt))
    )
    event = ev_res.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Proctoring event not found")

    user_res = await db.execute(select(User).where(User.id == profile.user_id))
    user = user_res.scalar_one()
    await _verify_trainer_assessment_access(db, profile.user_id, user.role, event.attempt.test_id)

    event.review_status = payload.status.upper()
    review = ProctoringReview(
        event_id=event.id,
        session_id=event.session_id,
        reviewer_id=user.id,
        status=payload.status.upper(),
        notes=payload.notes,
        reviewed_at=now_utc(),
    )
    db.add(review)
    await db.commit()
    await db.refresh(review)

    return ProctoringReviewOut(
        id=review.id,
        event_id=review.event_id,
        session_id=review.session_id,
        reviewer_id=review.reviewer_id,
        reviewer_name=user.full_name,
        status=review.status,
        notes=review.notes,
        reviewed_at=review.reviewed_at,
    )


@router.get("/events/{event_id}/reviews", response_model=List[ProctoringReviewOut])
async def get_event_review_history(
    event_id: int,
    profile: TrainerProfile = Depends(get_trainer_profile),
    db: AsyncSession = Depends(get_db),
):
    ev_res = await db.execute(
        select(ProctoringEvent)
        .where(ProctoringEvent.id == event_id)
        .options(selectinload(ProctoringEvent.attempt))
    )
    event = ev_res.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Proctoring event not found")

    user_res = await db.execute(select(User).where(User.id == profile.user_id))
    user = user_res.scalar_one()
    await _verify_trainer_assessment_access(db, profile.user_id, user.role, event.attempt.test_id)

    rev_res = await db.execute(
        select(ProctoringReview)
        .where(ProctoringReview.event_id == event_id)
        .options(selectinload(ProctoringReview.reviewer))
        .order_by(ProctoringReview.reviewed_at.desc())
    )
    reviews = list(rev_res.scalars().all())
    return [
        ProctoringReviewOut(
            id=r.id,
            event_id=r.event_id,
            session_id=r.session_id,
            reviewer_id=r.reviewer_id,
            reviewer_name=r.reviewer.full_name if r.reviewer else "Trainer",
            status=r.status,
            notes=r.notes,
            reviewed_at=r.reviewed_at,
        )
        for r in reviews
    ]


# ─────────────────────── Authenticated Trainer WebSocket ───────────────────────

@router.websocket("/ws/trainer/{assessment_id}")
async def trainer_proctoring_ws(
    websocket: WebSocket,
    assessment_id: int,
    token: Optional[str] = Query(default=None),
):
    if not token:
        await websocket.close(code=4001, reason="Missing authentication token")
        return

    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        await websocket.close(code=4001, reason="Invalid or expired token")
        return

    user_id = payload.get("sub")
    if not user_id:
        await websocket.close(code=4001, reason="Invalid token subject")
        return

    async with AsyncSessionLocal() as db:
        u_res = await db.execute(select(User).where(User.id == int(user_id)))
        user = u_res.scalar_one_or_none()
        if not user or not user.is_active or user.role not in (UserRole.TRAINER, UserRole.ADMIN):
            await websocket.close(code=4003, reason="Trainer or Admin authorization required")
            return

        try:
            await _verify_trainer_assessment_access(db, user.id, user.role, assessment_id)
        except HTTPException:
            await websocket.close(code=4003, reason="Not authorized for this assessment")
            return

    await ws_manager.connect(assessment_id, websocket)
    try:
        await websocket.send_json({
            "type": "CONNECTED",
            "assessment_id": assessment_id,
            "message": "Live proctoring telemetry stream connected.",
        })
        while True:
            # Keep connection alive; ignore client pings or respond with pong
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(assessment_id, websocket)
    except Exception:
        ws_manager.disconnect(assessment_id, websocket)
