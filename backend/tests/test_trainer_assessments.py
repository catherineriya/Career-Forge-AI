"""
End-to-End Test Suite for the Trainer Assessment Module:
1. Trainer logs in & browses filtered MCQ & Coding question banks.
2. Trainer creates a DRAFT assessment assigned to their batch with specific questions.
3. Trainer retrieves detail & updates the draft assessment.
4. Publishing an empty CODING/MIXED assessment is rejected with 400.
5. Trainer publishes the assessment.
6. Student in the assigned batch sees the assessment & starts it with the exact trainer-selected questions.
7. Student submits answers & Trainer sees the graded result in /trainers/tests/{id}/results.
8. Trainer deletes the test cleanly.
"""
import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app


@pytest.mark.asyncio
async def test_trainer_assessment_full_workflow():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Login trainer & student
        tr_res = await client.post("/api/auth/login", json={
            "email": "trainer@careerforge.ai",
            "password": "Trainer@1234",
        })
        assert tr_res.status_code == 200
        tr_headers = {"Authorization": f"Bearer {tr_res.json()['access_token']}"}

        st_res = await client.post("/api/auth/login", json={
            "email": "student@careerforge.ai",
            "password": "Student@1234",
        })
        assert st_res.status_code == 200
        st_headers = {"Authorization": f"Bearer {st_res.json()['access_token']}"}

        # 2. Fetch trainer batches & filtered questions
        batches_res = await client.get("/api/trainers/batches", headers=tr_headers)
        assert batches_res.status_code == 200
        batches = batches_res.json()
        assert len(batches) >= 1
        batch_id = batches[0]["id"]

        q_res = await client.get("/api/trainers/questions?limit=5", headers=tr_headers)
        assert q_res.status_code == 200
        questions = q_res.json()
        assert len(questions) >= 2
        picked_qids = [questions[0]["id"], questions[1]["id"]]

        cq_res = await client.get("/api/trainers/coding-questions", headers=tr_headers)
        assert cq_res.status_code == 200
        assert len(cq_res.json()) >= 1

        # 3. Validate empty CODING assessment cannot be published
        empty_coding_res = await client.post("/api/trainers/tests", json={
            "title": "Empty Coding Validation Check",
            "test_type": "CODING",
            "duration_minutes": 30,
            "total_marks": 20,
            "passing_marks": 10,
            "question_ids": [],
            "coding_question_ids": [],
        }, headers=tr_headers)
        assert empty_coding_res.status_code == 201
        empty_id = empty_coding_res.json()["id"]

        bad_pub = await client.post(f"/api/trainers/tests/{empty_id}/publish", headers=tr_headers)
        assert bad_pub.status_code == 400
        await client.delete(f"/api/trainers/tests/{empty_id}", headers=tr_headers)

        # 4. Create APTITUDE draft assessment assigned to batch with 2 specific questions
        create_res = await client.post("/api/trainers/tests", json={
            "title": "E2E Trainer Assessment Check",
            "description": "Automated E2E verification test",
            "test_type": "APTITUDE",
            "batch_id": batch_id,
            "duration_minutes": 30,
            "total_marks": 2,
            "passing_marks": 1,
            "randomize_questions": False,
            "show_results_immediately": True,
            "question_ids": picked_qids,
        }, headers=tr_headers)
        assert create_res.status_code == 201
        test_id = create_res.json()["id"]
        assert create_res.json()["status"] == "DRAFT"
        assert create_res.json()["question_count"] == 2

        # 5. Get detail & update title
        det_res = await client.get(f"/api/trainers/tests/{test_id}", headers=tr_headers)
        assert det_res.status_code == 200
        assert len(det_res.json()["questions"]) == 2

        upd_res = await client.put(f"/api/trainers/tests/{test_id}", json={
            "title": "E2E Trainer Assessment Updated",
            "question_ids": picked_qids,
        }, headers=tr_headers)
        assert upd_res.status_code == 200
        assert upd_res.json()["title"] == "E2E Trainer Assessment Updated"

        # 6. Publish assessment
        pub_res = await client.post(f"/api/trainers/tests/{test_id}/publish", headers=tr_headers)
        assert pub_res.status_code == 200

        # 7. Student sees published assessment and receives exact trainer-selected questions
        st_tests_res = await client.get("/api/students/tests", headers=st_headers)
        assert st_tests_res.status_code == 200
        found = next((t for t in st_tests_res.json() if t["id"] == test_id), None)
        assert found is not None
        assert found["question_count"] == 2

        start_res = await client.post(f"/api/students/tests/{test_id}/start", headers=st_headers)
        assert start_res.status_code == 200
        attempt_id = start_res.json()["attempt_id"]
        started_qs = start_res.json()["questions"]
        assert [q["id"] for q in started_qs] == picked_qids

        # 8. Student submits answers
        sub_res = await client.post("/api/students/tests/submit", json={
            "attempt_id": attempt_id,
            "answers": [
                {"question_id": q["id"], "selected_option_id": q["options"][0]["id"], "time_taken_seconds": 10}
                for q in started_qs
            ],
        }, headers=st_headers)
        assert sub_res.status_code == 200

        # 9. Trainer sees submission in results
        res_list = await client.get(f"/api/trainers/tests/{test_id}/results", headers=tr_headers)
        assert res_list.status_code == 200
        assert any(r["attempt_id"] == attempt_id for r in res_list.json())

        # 10. Cleanup
        del_res = await client.delete(f"/api/trainers/tests/{test_id}", headers=tr_headers)
        assert del_res.status_code == 200
