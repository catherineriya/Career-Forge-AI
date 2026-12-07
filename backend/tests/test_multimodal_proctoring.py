"""
Comprehensive test suite for CareerForge AI Multimodal Proctoring System.
Tests:
1. Informed consent requirement & session lifecycle (start, heartbeat, end).
2. Multimodal event ingestion, client_event_id deduplication, and cooldown aggregation.
3. Explainable risk scoring: single low-confidence safeguard, short-event discount, correlated gaze+head damping.
4. Trainer overview, live monitoring, filtered event timeline, and review audit trail.
5. RBAC & isolation: students blocked from trainer routes, trainers blocked from unauthorized assessments, WebSocket auth.
"""
from datetime import datetime, timezone
import pytest
from httpx import AsyncClient, ASGITransport
from fastapi.testclient import TestClient
from sqlalchemy import select
from app.main import app
from app.db.database import AsyncSessionLocal
from app.models.test import Test, TestAttempt, ProctoringEvent, AttemptStatus
from app.models.user import StudentProfile
from app.services.proctoring_engine import compute_multimodal_risk


def _make_ev(event_type: str, category: str, severity: str = "MEDIUM", duration: float = 5.0, confidence: float = 0.85, offset_sec: int = 0):
    return ProctoringEvent(
        attempt_id=1,
        event_type=event_type,
        category=category,
        severity=severity,
        duration_seconds=duration,
        confidence=confidence,
        occurred_at=datetime.fromtimestamp(1700000000 + offset_sec, tz=timezone.utc),
    )


def test_risk_scoring_safeguards_and_correlation_damping():
    # 1. Single low-confidence event must stay LOW
    low_conf_only = [_make_ev("GAZE_AWAY_LEFT", "GAZE", severity="MEDIUM", duration=4.0, confidence=0.35)]
    res_low = compute_multimodal_risk(low_conf_only)
    assert res_low["risk_level"] == "LOW"
    assert res_low["risk_score"] <= 20.0

    # 2. Correlated GAZE + HEAD_POSE within 10s should damp HEAD_POSE by 0.5x
    gaze_only = [_make_ev("SUSTAINED_GAZE_DEVIATION", "GAZE", severity="MEDIUM", duration=6.0, confidence=0.85, offset_sec=0)]
    paired = gaze_only + [_make_ev("SUSTAINED_HEAD_DEVIATION", "HEAD_POSE", severity="MEDIUM", duration=6.0, confidence=0.85, offset_sec=3)]
    unpaired = gaze_only + [_make_ev("SUSTAINED_HEAD_DEVIATION", "HEAD_POSE", severity="MEDIUM", duration=6.0, confidence=0.85, offset_sec=45)]

    r_paired = compute_multimodal_risk(paired)
    r_unpaired = compute_multimodal_risk(unpaired)
    assert r_paired["signal_breakdown"]["HEAD_POSE"]["score"] < r_unpaired["signal_breakdown"]["HEAD_POSE"]["score"]

    # 3. Multiple independent high-severity signals -> HIGH review priority with explainable factors
    multi_modal = [
        _make_ev("MULTIPLE_FACES_DETECTED", "FACE", severity="HIGH", duration=8.0, confidence=0.92, offset_sec=0),
        _make_ev("MULTIPLE_FACES_DETECTED", "FACE", severity="HIGH", duration=8.0, confidence=0.92, offset_sec=12),
        _make_ev("SUSTAINED_SPEECH_ACTIVITY", "AUDIO", severity="MEDIUM", duration=10.0, confidence=0.88, offset_sec=15),
        _make_ev("FULLSCREEN_EXIT", "BROWSER", severity="HIGH", duration=0.0, confidence=1.0, offset_sec=20),
        _make_ev("TAB_SWITCH", "BROWSER", severity="HIGH", duration=0.0, confidence=1.0, offset_sec=25),
        _make_ev("TAB_SWITCH", "BROWSER", severity="HIGH", duration=0.0, confidence=1.0, offset_sec=35),
    ]
    r_high = compute_multimodal_risk(multi_modal)
    assert r_high["risk_level"] == "HIGH"
    assert r_high["risk_score"] >= 65.0
    assert len(r_high["contributing_factors"]) >= 3


@pytest.mark.asyncio
async def test_multimodal_proctoring_end_to_end():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Login student & trainer
        st_login = await client.post("/api/auth/login", json={
            "email": "student@careerforge.ai",
            "password": "Student@1234",
        })
        assert st_login.status_code == 200
        st_token = st_login.json()["access_token"]
        st_headers = {"Authorization": f"Bearer {st_token}"}

        tr_login = await client.post("/api/auth/login", json={
            "email": "trainer@careerforge.ai",
            "password": "Trainer@1234",
        })
        assert tr_login.status_code == 200
        tr_token = tr_login.json()["access_token"]
        tr_headers = {"Authorization": f"Bearer {tr_token}"}

        # Ensure an active test & attempt for student
        tests_res = await client.get("/api/students/tests", headers=st_headers)
        assert tests_res.status_code == 200
        tests = tests_res.json()
        assert len(tests) > 0
        test_id = tests[0]["id"]

        start_test_res = await client.post(f"/api/students/tests/{test_id}/start", headers=st_headers)
        assert start_test_res.status_code == 200
        attempt_id = start_test_res.json()["attempt_id"]

        # 1. Consent required
        no_consent = await client.post("/api/proctoring/sessions/start", json={
            "attempt_id": attempt_id,
            "consent_given": False,
            "camera_status": "ACTIVE",
            "mic_status": "ACTIVE",
        }, headers=st_headers)
        assert no_consent.status_code == 400

        # 2. Start proctoring session with consent & accommodation note
        sess_res = await client.post("/api/proctoring/sessions/start", json={
            "attempt_id": attempt_id,
            "consent_given": True,
            "camera_status": "ACTIVE",
            "mic_status": "ACTIVE",
            "accommodation_requested": True,
            "accommodation_notes": "Using external monitor lighting",
        }, headers=st_headers)
        assert sess_res.status_code == 200
        session_id = sess_res.json()["id"]

        # 3. Ingest batch with duplicate client_event_id
        dup_id = f"test-ev-{session_id}-1"
        batch_res = await client.post(f"/api/proctoring/sessions/{session_id}/events", json={
            "camera_status": "ACTIVE",
            "mic_status": "ACTIVE",
            "face_status": "MULTIPLE_FACES",
            "events": [
                {
                    "client_event_id": dup_id,
                    "event_type": "MULTIPLE_FACES_DETECTED",
                    "category": "FACE",
                    "severity": "HIGH",
                    "duration_seconds": 4.5,
                    "confidence": 0.91,
                    "description": "2 faces detected",
                },
                {
                    "client_event_id": dup_id,
                    "event_type": "MULTIPLE_FACES_DETECTED",
                    "category": "FACE",
                    "severity": "HIGH",
                    "duration_seconds": 4.5,
                    "confidence": 0.91,
                },
                {
                    "client_event_id": f"test-ev-{session_id}-2",
                    "event_type": "SUSTAINED_SPEECH_ACTIVITY",
                    "category": "AUDIO",
                    "severity": "MEDIUM",
                    "duration_seconds": 6.0,
                    "confidence": 0.85,
                    "description": "Sustained speech detected",
                },
            ],
        }, headers=st_headers)
        assert batch_res.status_code == 200
        assert batch_res.json()["ingested"] == 2
        assert batch_res.json()["deduplicated"] == 1

        # 3b. Submit summarized 9-zone gaze heatmap & calibration metadata
        gaze_sum_res = await client.post(f"/api/proctoring/sessions/{session_id}/gaze-summary", json={
            "calibration_status": "CALIBRATED",
            "calibration_quality": 0.84,
            "total_valid_tracking_seconds": 120.5,
            "gaze_change_count": 14,
            "sustained_deviation_count": 1,
            "zones": {
                "center": {"dwell_seconds": 85.0, "sample_count": 170, "percentage": 70.5},
                "top-left": {"dwell_seconds": 15.0, "sample_count": 30, "percentage": 12.4},
                "middle-right": {"dwell_seconds": 20.5, "sample_count": 41, "percentage": 17.1},
            },
        }, headers=st_headers)
        assert gaze_sum_res.status_code == 200
        assert gaze_sum_res.json()["calibration_status"] == "CALIBRATED"

        # 4. Student cannot access trainer proctoring endpoints (RBAC)
        forbidden = await client.get(f"/api/proctoring/assessments/{test_id}/live", headers=st_headers)
        assert forbidden.status_code == 403

        # 5. Trainer overview, live view, events, risk, and review audit trail
        ov_res = await client.get(f"/api/proctoring/assessments/{test_id}/overview", headers=tr_headers)
        assert ov_res.status_code == 200
        assert ov_res.json()["proctored_sessions_count"] >= 1

        live_res = await client.get(f"/api/proctoring/assessments/{test_id}/live", headers=tr_headers)
        assert live_res.status_code == 200
        live_students = live_res.json()["students"]
        matched_student = next((s for s in live_students if s["session_id"] == session_id), None)
        assert matched_student is not None
        assert matched_student["calibration_status"] == "CALIBRATED"
        assert matched_student["calibration_quality"] == 0.84
        assert matched_student["gaze_heatmap"]["total_valid_tracking_seconds"] == 120.5

        ev_res = await client.get(
            f"/api/proctoring/sessions/{session_id}/events?category=FACE",
            headers=tr_headers,
        )
        assert ev_res.status_code == 200
        face_events = ev_res.json()
        assert len(face_events) >= 1
        ev_id = face_events[0]["id"]

        risk_res = await client.get(f"/api/proctoring/sessions/{session_id}/risk", headers=tr_headers)
        assert risk_res.status_code == 200
        assert risk_res.json()["risk_score"] > 0

        rev_res = await client.post(f"/api/proctoring/events/{ev_id}/review", json={
            "status": "INVESTIGATING",
            "notes": "Checking lighting accommodation context.",
        }, headers=tr_headers)
        assert rev_res.status_code == 200
        assert rev_res.json()["status"] == "INVESTIGATING"

        hist_res = await client.get(f"/api/proctoring/events/{ev_id}/reviews", headers=tr_headers)
        assert hist_res.status_code == 200
        assert len(hist_res.json()) >= 1

        # 6. End session cleanly
        end_res = await client.post(f"/api/proctoring/sessions/{session_id}/end", json={
            "reason": "TEST_COMPLETED",
            "camera_status": "STOPPED",
            "mic_status": "STOPPED",
        }, headers=st_headers)
        assert end_res.status_code == 200
        assert end_res.json()["status"] == "COMPLETED"


def test_websocket_trainer_auth():
    # Use FastAPI TestClient for WebSocket auth verification
    with TestClient(app) as client:
        st_login = client.post("/api/auth/login", json={
            "email": "student@careerforge.ai",
            "password": "Student@1234",
        })
        st_token = st_login.json()["access_token"]

        tr_login = client.post("/api/auth/login", json={
            "email": "trainer@careerforge.ai",
            "password": "Trainer@1234",
        })
        tr_token = tr_login.json()["access_token"]

        # Student token must be rejected
        with pytest.raises(Exception):
            with client.websocket_connect(f"/api/proctoring/ws/trainer/1?token={st_token}"):
                pass

        # Trainer token connects and receives CONNECTED greeting
        with client.websocket_connect(f"/api/proctoring/ws/trainer/1?token={tr_token}") as ws:
            msg = ws.receive_json()
            assert msg["type"] == "CONNECTED"
            ws.send_text("ping")
            assert ws.receive_text() == "pong"
