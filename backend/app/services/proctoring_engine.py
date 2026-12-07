"""
Unified Multimodal Proctoring Event Engine & Explainable Risk Analysis.

Responsibilities:
- Event normalization, validation, deduplication, and duration aggregation
- Session device/presence status synchronization
- Configurable weighted multimodal risk scoring (review-priority indicator)
  with correlated-signal damping, short-event discounting, and single low-confidence protection
"""
from __future__ import annotations
from datetime import datetime, timedelta, timezone
from typing import List, Dict, Any, Optional, Tuple
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import logging

from app.models.test import ProctoringEvent
from app.models.proctoring import ProctoringSession, ProctoringRiskAssessment
from app.schemas.proctoring import MultimodalEventItem

logger = logging.getLogger(__name__)

VALID_CATEGORIES = {"FACE", "GAZE", "HEAD_POSE", "AUDIO", "BROWSER", "SYSTEM"}
VALID_SEVERITIES = {"LOW", "MEDIUM", "HIGH"}

# Events that represent benign/informational status rather than risk signals
INFORMATIONAL_EVENTS = {
    "FACE_PRESENT",
    "ADDITIONAL_FACE_DISAPPEARED",
    "MICROPHONE_ACTIVE",
    "SESSION_STARTED",
    "SESSION_ENDED",
    "CAMERA_ACTIVE",
}

# Cooldown window (seconds) for aggregating repeated identical events
THROTTLE_COOLDOWN_SECONDS = {
    "FACE": 8.0,
    "GAZE": 8.0,
    "HEAD_POSE": 8.0,
    "AUDIO": 8.0,
    "BROWSER": 2.0,
    "SYSTEM": 5.0,
}

# Configurable multimodal weights (max contribution per category capped to prevent runaway scores)
RISK_CONFIG = {
    "category_caps": {
        "FACE": 38.0,
        "GAZE": 22.0,
        "HEAD_POSE": 18.0,
        "AUDIO": 24.0,
        "BROWSER": 40.0,
        "SYSTEM": 18.0,
    },
    "base_weights": {
        # Face
        "MULTIPLE_FACES_DETECTED": 18.0,
        "FACE_MISSING_DURATION_EXCEEDED": 12.0,
        "FACE_TRACKING_LOST": 6.0,
        "FACE_NOT_DETECTED": 5.0,
        "FACE_OUT_OF_FRAME": 6.0,
        "FACE_POSITION_UNUSUAL": 4.0,
        # Gaze
        "SUSTAINED_GAZE_DEVIATION": 10.0,
        "GAZE_AWAY_LEFT": 4.0,
        "GAZE_AWAY_RIGHT": 4.0,
        "GAZE_AWAY_UP": 3.5,
        "GAZE_AWAY_DOWN": 4.0,
        "GAZE_CALIBRATION_FAILED": 2.0,
        # Head Pose
        "SUSTAINED_HEAD_DEVIATION": 9.0,
        "HEAD_POSE_DEVIATION": 8.0,
        "HEAD_TURNED_LEFT": 4.0,
        "HEAD_TURNED_RIGHT": 4.0,
        "HEAD_LOOKING_UP": 3.5,
        "HEAD_LOOKING_DOWN": 4.0,
        # Audio
        "SUSTAINED_SPEECH_ACTIVITY": 11.0,
        "REPEATED_AUDIO_ACTIVITY": 9.0,
        "SPEECH_ACTIVITY_DETECTED": 4.5,
        "UNUSUAL_AUDIO_ACTIVITY": 5.0,
        "MICROPHONE_INTERRUPTED": 6.0,
        "MICROPHONE_UNAVAILABLE": 5.0,
        # Browser
        "FULLSCREEN_EXIT": 14.0,
        "TAB_SWITCH": 10.0,
        "PAGE_VISIBILITY_HIDDEN": 9.0,
        "WINDOW_BLUR": 6.0,
        "CLIPBOARD_PASTE": 9.0,
        "PASTE_ATTEMPT": 9.0,
        "CLIPBOARD_COPY": 6.0,
        "COPY_ATTEMPT": 6.0,
        "UNEXPECTED_NAVIGATION": 12.0,
        "PAGE_RELOAD": 10.0,
        # System / Device
        "CAMERA_DISCONNECTED": 10.0,
        "CAMERA_FEED_INTERRUPTED": 8.0,
        "CAMERA_PERMISSION_DENIED": 10.0,
        "NETWORK_INTERRUPTION": 4.0,
    },
    "thresholds": {
        "MEDIUM": 30.0,
        "HIGH": 65.0,
    },
}


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def infer_category(event_type: str, provided: Optional[str] = None) -> str:
    if provided and provided.upper() in VALID_CATEGORIES:
        return provided.upper()
    et = event_type.upper()
    if "FACE" in et:
        return "FACE"
    if "GAZE" in et:
        return "GAZE"
    if "HEAD" in et:
        return "HEAD_POSE"
    if "SPEECH" in et or "AUDIO" in et or "MIC" in et:
        return "AUDIO"
    if "CAMERA" in et or "NETWORK" in et or "SESSION" in et:
        return "SYSTEM"
    return "BROWSER"


def normalize_severity(sev: Optional[str]) -> str:
    if sev and sev.upper() in VALID_SEVERITIES:
        return sev.upper()
    return "LOW"


def _apply_session_status_from_event(session: ProctoringSession, event_type: str, occurred_at: datetime) -> None:
    et = event_type.upper()
    session.last_heartbeat_at = occurred_at
    session.latest_event_at = occurred_at

    # Camera status updates
    if et in {"CAMERA_ACTIVE", "FACE_PRESENT"}:
        session.camera_status = "ACTIVE"
    elif et in {"CAMERA_DISCONNECTED", "CAMERA_FEED_INTERRUPTED"}:
        session.camera_status = "DISCONNECTED"
    elif et == "CAMERA_PERMISSION_DENIED":
        session.camera_status = "DENIED"

    # Mic status updates
    if et in {"MICROPHONE_ACTIVE", "SPEECH_ACTIVITY_DETECTED", "SUSTAINED_SPEECH_ACTIVITY"}:
        session.mic_status = "ACTIVE"
    elif et in {"MICROPHONE_INTERRUPTED", "MICROPHONE_UNAVAILABLE"}:
        session.mic_status = "DISCONNECTED"

    # Face status updates
    if et == "FACE_PRESENT" or et == "ADDITIONAL_FACE_DISAPPEARED":
        session.face_status = "PRESENT"
    elif et in {"FACE_NOT_DETECTED", "FACE_MISSING_DURATION_EXCEEDED"}:
        session.face_status = "NOT_DETECTED"
    elif et == "MULTIPLE_FACES_DETECTED":
        session.face_status = "MULTIPLE_FACES"
    elif et == "FACE_OUT_OF_FRAME":
        session.face_status = "OUT_OF_FRAME"


async def ingest_proctoring_events(
    db: AsyncSession,
    session: ProctoringSession,
    items: List[MultimodalEventItem],
) -> Tuple[List[ProctoringEvent], int]:
    """
    Validates, deduplicates, throttles/aggregates, and persists a batch of proctoring events.
    Returns (persisted_or_updated_events, deduplicated_count).
    """
    persisted: List[ProctoringEvent] = []
    deduped = 0

    # Load recent events for this session (last 30 seconds) for cooldown aggregation
    cutoff = now_utc() - timedelta(seconds=30)
    recent_res = await db.execute(
        select(ProctoringEvent)
        .where(ProctoringEvent.session_id == session.id)
        .where(ProctoringEvent.occurred_at >= cutoff)
        .order_by(ProctoringEvent.occurred_at.desc())
    )
    recent_events = list(recent_res.scalars().all())

    # Collect existing client_event_ids to enforce idempotency
    client_ids = [item.client_event_id for item in items if item.client_event_id]
    existing_client_ids = set()
    if client_ids:
        cid_res = await db.execute(
            select(ProctoringEvent.client_event_id)
            .where(ProctoringEvent.session_id == session.id)
            .where(ProctoringEvent.client_event_id.in_(client_ids))
        )
        existing_client_ids = {r for r in cid_res.scalars().all() if r}

    for item in items:
        if item.client_event_id and item.client_event_id in existing_client_ids:
            deduped += 1
            continue

        norm_type = item.event_type.strip().upper()
        category = infer_category(norm_type, item.category)
        severity = normalize_severity(item.severity)
        ts = item.occurred_at or now_utc()
        if ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)

        _apply_session_status_from_event(session, norm_type, ts)

        # Check cooldown aggregation for non-unique repeated state events
        cooldown = THROTTLE_COOLDOWN_SECONDS.get(category, 5.0)
        matching_recent = next(
            (
                ev for ev in recent_events
                if ev.event_type.upper() == norm_type
                and abs((ts - ev.occurred_at).total_seconds()) <= cooldown
            ),
            None,
        )

        if matching_recent and norm_type not in {"TAB_SWITCH", "FULLSCREEN_EXIT", "UNEXPECTED_NAVIGATION"}:
            # Aggregate duration & update latest timestamp instead of writing duplicate rows
            if item.duration_seconds > 0:
                matching_recent.duration_seconds = round(
                    max(matching_recent.duration_seconds, item.duration_seconds), 2
                )
            if item.confidence is not None:
                matching_recent.confidence = round(
                    max(matching_recent.confidence or 0.0, item.confidence), 3
                )
            matching_recent.occurred_at = ts
            deduped += 1
            persisted.append(matching_recent)
            continue

        ev = ProctoringEvent(
            attempt_id=session.attempt_id,
            session_id=session.id,
            event_type=norm_type,
            category=category,
            severity=severity,
            duration_seconds=round(float(item.duration_seconds or 0.0), 2),
            confidence=round(float(item.confidence), 3) if item.confidence is not None else None,
            review_status="REVIEWED" if norm_type in INFORMATIONAL_EVENTS else "PENDING",
            client_event_id=item.client_event_id,
            description=item.description,
            event_metadata=item.event_metadata,
            occurred_at=ts,
        )
        db.add(ev)
        recent_events.insert(0, ev)
        if item.client_event_id:
            existing_client_ids.add(item.client_event_id)
        persisted.append(ev)

    await db.flush()
    return persisted, deduped


def compute_multimodal_risk(events: List[ProctoringEvent]) -> Dict[str, Any]:
    """
    Computes an explainable, configurable multimodal review-priority risk score (0-100).

    Safeguards:
    - Informational status events contribute 0 risk.
    - Single low-confidence event (< 0.45) cannot trigger MEDIUM or HIGH risk.
    - Short duration events (< 3s) are discounted (0.35x).
    - Correlated GAZE + HEAD_POSE events occurring within 10s are damped (0.5x on HEAD_POSE)
      so looking away is not double-counted.
    - Per-category saturation caps prevent one noisy sensor from dominating.
    """
    categories = ["FACE", "GAZE", "HEAD_POSE", "AUDIO", "BROWSER", "SYSTEM"]
    breakdown: Dict[str, Dict[str, Any]] = {
        cat: {"score": 0.0, "count": 0, "total_duration_seconds": 0.0, "high_severity_count": 0}
        for cat in categories
    }

    sorted_events = sorted(events, key=lambda e: e.occurred_at)
    gaze_timestamps = [
        e.occurred_at for e in sorted_events
        if (e.category or "").upper() == "GAZE" and e.event_type.upper() not in INFORMATIONAL_EVENTS
    ]

    flagged_events = 0
    non_info_events: List[ProctoringEvent] = []

    for ev in sorted_events:
        etype = ev.event_type.upper()
        if etype in INFORMATIONAL_EVENTS:
            continue

        flagged_events += 1
        non_info_events.append(ev)
        cat = infer_category(etype, ev.category)
        if cat not in breakdown:
            breakdown[cat] = {"score": 0.0, "count": 0, "total_duration_seconds": 0.0, "high_severity_count": 0}

        base = RISK_CONFIG["base_weights"].get(etype, 4.0)

        # Severity multiplier
        sev_mult = {"LOW": 0.75, "MEDIUM": 1.0, "HIGH": 1.35}.get((ev.severity or "LOW").upper(), 1.0)

        # Confidence factor (low-confidence protection)
        conf = ev.confidence if ev.confidence is not None else 0.85
        conf_mult = 0.2 if conf < 0.45 else (0.75 if conf < 0.7 else 1.0)

        # Duration factor for continuous-signal categories
        dur = float(ev.duration_seconds or 0.0)
        if cat in {"FACE", "GAZE", "HEAD_POSE", "AUDIO"}:
            if dur <= 0.0:
                dur_mult = 0.7
            elif dur < 3.0:
                dur_mult = 0.35
            elif dur < 8.0:
                dur_mult = 1.0
            else:
                dur_mult = min(1.8, 1.0 + (dur - 8.0) / 20.0)
        else:
            dur_mult = 1.0

        # Correlated signal damping: if HEAD_POSE occurs within 10s of a GAZE event, damp HEAD_POSE by 0.5x
        corr_mult = 1.0
        if cat == "HEAD_POSE" and gaze_timestamps:
            if any(abs((ev.occurred_at - gts).total_seconds()) <= 10.0 for gts in gaze_timestamps):
                corr_mult = 0.5

        contribution = base * sev_mult * conf_mult * dur_mult * corr_mult

        breakdown[cat]["count"] += 1
        breakdown[cat]["total_duration_seconds"] = round(breakdown[cat]["total_duration_seconds"] + dur, 1)
        if (ev.severity or "").upper() == "HIGH":
            breakdown[cat]["high_severity_count"] += 1
        breakdown[cat]["score"] = round(
            min(RISK_CONFIG["category_caps"].get(cat, 25.0), breakdown[cat]["score"] + contribution),
            2,
        )

    raw_total = sum(v["score"] for v in breakdown.values())
    active_categories = [cat for cat, v in breakdown.items() if v["count"] > 0]

    # Independent multi-modal corroboration bonus (excluding correlated GAZE+HEAD_POSE pair)
    distinct_independent = set(active_categories)
    if "GAZE" in distinct_independent and "HEAD_POSE" in distinct_independent:
        distinct_independent.discard("HEAD_POSE")
    if len(distinct_independent) >= 3:
        raw_total += 8.0

    # Safeguard: a single low-confidence event cannot elevate risk above LOW
    if len(non_info_events) <= 1:
        single_conf = (non_info_events[0].confidence if non_info_events and non_info_events[0].confidence is not None else 0.85)
        if single_conf < 0.65:
            raw_total = min(raw_total, 20.0)

    risk_score = round(min(100.0, max(0.0, raw_total)), 1)

    if risk_score >= RISK_CONFIG["thresholds"]["HIGH"]:
        risk_level = "HIGH"
        priority_label = "High Review Priority"
    elif risk_score >= RISK_CONFIG["thresholds"]["MEDIUM"]:
        risk_level = "MEDIUM"
        priority_label = "Medium Review Priority"
    else:
        risk_level = "LOW"
        priority_label = "Low Review Priority"

    # Build human-readable explainable contributing factors
    factors: List[str] = []
    if breakdown["FACE"]["count"] > 0:
        factors.append(
            f"Face presence signals: {breakdown['FACE']['count']} event(s) "
            f"({breakdown['FACE']['total_duration_seconds']}s total)"
        )
    if breakdown["GAZE"]["count"] > 0:
        factors.append(
            f"Gaze deviation signals: {breakdown['GAZE']['count']} event(s) "
            f"({breakdown['GAZE']['total_duration_seconds']}s total)"
        )
    if breakdown["HEAD_POSE"]["count"] > 0:
        factors.append(
            f"Head orientation signals: {breakdown['HEAD_POSE']['count']} event(s) "
            f"(damped when paired with gaze)"
        )
    if breakdown["AUDIO"]["count"] > 0:
        factors.append(
            f"Audio/speech activity signals: {breakdown['AUDIO']['count']} event(s) "
            f"({breakdown['AUDIO']['total_duration_seconds']}s total)"
        )
    if breakdown["BROWSER"]["count"] > 0:
        factors.append(
            f"Browser focus/fullscreen/clipboard events: {breakdown['BROWSER']['count']} event(s)"
        )
    if breakdown["SYSTEM"]["count"] > 0:
        factors.append(
            f"Device/network interruptions: {breakdown['SYSTEM']['count']} event(s)"
        )
    if not factors:
        factors.append("No anomalous behavioral or device signals recorded.")

    return {
        "risk_score": risk_score,
        "risk_level": risk_level,
        "review_priority_label": priority_label,
        "signal_breakdown": breakdown,
        "contributing_factors": factors,
        "total_events": len(events),
        "flagged_events": flagged_events,
    }


async def update_session_risk_assessment(
    db: AsyncSession,
    session: ProctoringSession,
) -> ProctoringRiskAssessment:
    """Recomputes and persists ProctoringRiskAssessment for the given session."""
    # Attach any unlinked events for this attempt to the session
    unlinked_res = await db.execute(
        select(ProctoringEvent).where(
            ProctoringEvent.attempt_id == session.attempt_id,
            ProctoringEvent.session_id.is_(None),
        )
    )
    for ev in unlinked_res.scalars().all():
        ev.session_id = session.id

    ev_res = await db.execute(
        select(ProctoringEvent).where(ProctoringEvent.session_id == session.id)
    )
    events = list(ev_res.scalars().all())
    computed = compute_multimodal_risk(events)

    ra_res = await db.execute(
        select(ProctoringRiskAssessment).where(ProctoringRiskAssessment.session_id == session.id)
    )
    ra = ra_res.scalar_one_or_none()
    if not ra:
        ra = ProctoringRiskAssessment(
            session_id=session.id,
            attempt_id=session.attempt_id,
        )
        db.add(ra)

    ra.risk_score = computed["risk_score"]
    ra.risk_level = computed["risk_level"]
    ra.signal_breakdown = computed["signal_breakdown"]
    ra.contributing_factors = computed["contributing_factors"]
    ra.total_events = computed["total_events"]
    ra.flagged_events = computed["flagged_events"]
    ra.updated_at = now_utc()
    await db.flush()
    return ra


async def finalize_session_for_attempt(
    db: AsyncSession,
    attempt_id: int,
) -> Optional[Tuple[ProctoringSession, ProctoringRiskAssessment]]:
    """
    Idempotently finalizes the ProctoringSession linked to an attempt when the
    student submits or times out, ensuring session status and risk are persisted.
    """
    res = await db.execute(
        select(ProctoringSession).where(ProctoringSession.attempt_id == attempt_id)
    )
    session = res.scalar_one_or_none()
    if not session:
        return None

    if session.status != "COMPLETED":
        session.status = "COMPLETED"
    if not session.ended_at:
        session.ended_at = now_utc()
    if session.camera_status == "ACTIVE":
        session.camera_status = "STOPPED"
    if session.mic_status == "ACTIVE":
        session.mic_status = "STOPPED"

    risk = await update_session_risk_assessment(db, session)
    await db.flush()
    return session, risk
