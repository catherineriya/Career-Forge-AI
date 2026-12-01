"""
Comprehensive test suite for the CareerForge AI Verbal Ability Module.
Tests:
1. 8 Verbal Ability sections and all curriculum topics in PostgreSQL.
2. Reading Comprehension & Cloze passages and question linkage.
3. Adaptive practice session generation & passage delivery.
4. Answer submission, Elo/IRT update, and dynamic verbal_score calculation.
5. ML feature engineering verbal telemetry compatibility.
6. Student AI & Trainer AI verbal performance tools & intent routing.
"""
import pytest
from httpx import AsyncClient, ASGITransport
from sqlalchemy import select
from app.main import app
from app.db.database import AsyncSessionLocal
from app.models.content import Subject, Topic, Question, Passage
from app.models.user import StudentProfile, TrainerProfile
from app.services.ai.student_intent import classify_student_intent, StudentQueryIntent
from app.services.ai.student_tools import get_my_verbal_performance
from app.services.ai.tools import build_trainer_context, tool_get_verbal_batch_performance
from app.ml.feature_engineering import extract_student_features, FEATURE_NAMES


EXPECTED_SECTIONS = {
    "Grammar",
    "Vocabulary",
    "Reading Comprehension",
    "Sentence Correction and Formation",
    "Verbal Reasoning",
    "Cloze Test",
    "Paragraph and Text Completion",
    "Written Communication",
}


@pytest.mark.asyncio
async def test_verbal_sections_and_topics_exist():
    async with AsyncSessionLocal() as db:
        subj = (await db.execute(select(Subject).where(Subject.name == "Verbal Ability"))).scalar_one_or_none()
        assert subj is not None, "Verbal Ability subject missing"

        topics = (await db.execute(select(Topic).where(Topic.subject_id == subj.id))).scalars().all()
        sections = {t.section for t in topics if t.section}
        assert EXPECTED_SECTIONS.issubset(sections), f"Missing sections: {EXPECTED_SECTIONS - sections}"
        assert len(topics) >= 49, f"Expected >= 49 verbal topics, got {len(topics)}"


@pytest.mark.asyncio
async def test_verbal_passages_linked_to_questions():
    async with AsyncSessionLocal() as db:
        passages = (await db.execute(select(Passage))).scalars().all()
        assert len(passages) >= 4, "Expected at least 4 reading comprehension/cloze passages"

        q_with_passage = (
            await db.execute(select(Question).where(Question.passage_id != None))
        ).scalars().all()
        assert len(q_with_passage) >= 15, "Expected >= 15 questions linked to passages"


@pytest.mark.asyncio
async def test_verbal_practice_session_with_passage_and_scoring():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        login_res = await client.post("/api/auth/login", json={
            "email": "student@careerforge.ai",
            "password": "Student@1234",
        })
        assert login_res.status_code == 200
        headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

        # Find "Passage-Based Questions" topic
        async with AsyncSessionLocal() as db:
            subj = (await db.execute(select(Subject).where(Subject.name == "Verbal Ability"))).scalar_one()
            top = (
                await db.execute(
                    select(Topic)
                    .where(Topic.subject_id == subj.id)
                    .where(Topic.name == "Passage-Based Questions")
                )
            ).scalar_one()
            rc_topic_id = top.id

        # Check API subjects/topics returns section
        topics_res = await client.get(f"/api/students/subjects/{subj.id}/topics", headers=headers)
        assert topics_res.status_code == 200
        topics_list = topics_res.json()
        assert any(t.get("section") == "Reading Comprehension" for t in topics_list)

        # Start practice session on Reading Comprehension topic
        sess_res = await client.post("/api/students/practice/session", json={
            "topic_id": rc_topic_id,
            "count": 2,
        }, headers=headers)
        assert sess_res.status_code == 200
        questions = sess_res.json()
        assert len(questions) >= 1
        q = questions[0]
        assert q.get("passage") is not None
        assert "title" in q["passage"] and "content" in q["passage"]

        # Submit an answer
        opt_id = q["options"][0]["id"]
        sub_res = await client.post("/api/students/practice/submit", json={
            "question_id": q["id"],
            "selected_option_id": opt_id,
            "time_taken_seconds": 25,
        }, headers=headers)
        assert sub_res.status_code == 200
        res_data = sub_res.json()
        assert "new_skill_rating" in res_data
        assert "adaptive_message" in res_data

        # Verify student dashboard includes verbal_score
        dash_res = await client.get("/api/students/dashboard", headers=headers)
        assert dash_res.status_code == 200
        assert "verbal_score" in dash_res.json()["student"]


@pytest.mark.asyncio
async def test_verbal_ml_and_ai_integration():
    # 1. Intent classification check
    assert classify_student_intent("How is my verbal performance in grammar?") == StudentQueryIntent.VERBAL_PERFORMANCE

    async with AsyncSessionLocal() as db:
        sp = (await db.execute(select(StudentProfile).limit(1))).scalar_one()
        # 2. ML Feature engineering check
        feats = await extract_student_features(db, sp.id)
        assert len(feats["feature_vector"]) == len(FEATURE_NAMES)
        assert "verbal_accuracy" in feats["features"]
        assert "verbal_mastery" in feats["features"]

        # 3. Student AI verbal tool
        v_perf = await get_my_verbal_performance(sp, db)
        assert "sections_breakdown" in v_perf
        assert "verbal_score" in v_perf

        # 4. Trainer AI verbal tool
        tp = (await db.execute(select(TrainerProfile).limit(1))).scalar_one()
        ctx = await build_trainer_context(db, tp)
        t_verbal = await tool_get_verbal_batch_performance(ctx, db)
        assert "avg_verbal_score" in t_verbal
        assert "sections_breakdown" in t_verbal
