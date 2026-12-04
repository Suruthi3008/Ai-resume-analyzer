from datetime import date

from app.main import app
from app.services import improvement_service, matching_service
from app.services.ai import get_ai_provider
from tests.fakes import FakeProvider
from tests.test_resumes import RESUME_TEXT, make_docx, signup, upload


def use_provider(provider):
    app.dependency_overrides[get_ai_provider] = lambda: provider


async def setup_user_with_resume_and_job(client, email, required=None, preferred=None):
    headers = await signup(client, email)
    resume = (await upload(client, headers, make_docx(RESUME_TEXT))).json()
    job = (
        await client.post(
            "/api/jobs",
            headers=headers,
            json={
                "company_name": "ABC Technologies",
                "job_title": "Backend Engineer",
                "description": "We build backend REST APIs with Python and FastAPI. You will deploy services with Docker and Kubernetes.",
                "required_skills": required if required is not None else ["Python", "FastAPI", "Kubernetes"],
                "preferred_skills": preferred if preferred is not None else ["AWS"],
            },
        )
    ).json()
    return headers, resume, job


# ---------- pure scoring ----------

def test_score_is_high_when_skills_and_terms_are_present():
    result = matching_service.score_match(
        required_skills=["Python", "FastAPI"],
        preferred_skills=[],
        description="Build backend REST APIs with Python and FastAPI.",
        resume_text=" ".join(RESUME_TEXT),
        resume_skills=["Python", "FastAPI", "Docker", "PostgreSQL", "Redis"],
        experience="Developed RESTful APIs using Python and FastAPI.",
        projects="Job board API built with FastAPI.",
    )
    assert result.score >= 80
    assert result.missing_skills == []


def test_missing_required_skill_is_reported_and_lowers_score():
    base = dict(
        description="backend services",
        resume_text="Python developer with backend services experience.",
        experience="Python backend services.",
        projects=None,
    )
    with_skill = matching_service.score_match(["Python"], [], resume_skills=["Python"], **base)
    without = matching_service.score_match(["Python", "Kubernetes"], [], resume_skills=["Python"], **base)
    assert without.missing_skills == ["Kubernetes"]
    assert without.score < with_skill.score


def test_job_without_skills_uses_neutral_skill_score():
    result = matching_service.score_match([], [], "backend", "backend work", [], None, None)
    assert result.breakdown["skills"] == 25.0
    assert any("no skills" in note for note in result.notes)


def test_skill_aliases_count_as_matches():
    result = matching_service.score_match(["PostgreSQL"], [], "", "I used postgres daily", ["PostgreSQL"], None, None)
    assert result.matched_skills == ["PostgreSQL"]


# ---------- endpoints without AI (fallback) ----------

async def test_analyze_job_detects_unlisted_skills_and_falls_back(client):
    headers, _, job = await setup_user_with_resume_and_job(client, "analyze@example.com")
    body = (await client.post("/api/ai/analyze-job", headers=headers, json={"job_id": job["id"]})).json()

    assert "Docker" in body["detected_skills"]
    assert "Python" not in body["detected_skills"]  # already listed
    assert body["ai_status"] == "fallback"
    assert body["summary"] is None


async def test_match_resume_without_ai_is_explainable_and_persisted(client):
    headers, resume, job = await setup_user_with_resume_and_job(client, "match@example.com")
    response = await client.post("/api/ai/match-resume", headers=headers, json={"resume_id": resume["id"], "job_id": job["id"]})

    assert response.status_code == 200
    body = response.json()
    assert body["ai_status"] == "fallback"
    assert body["ai_summary"] is None
    assert "Kubernetes" in body["missing_skills"]
    assert set(body["breakdown"]) == {"skills", "keywords", "experience", "projects"}
    assert round(sum(body["breakdown"].values())) == body["match_score"]
    assert any("Kubernetes" in r for r in body["recommendations"])


async def test_match_score_appears_on_application_and_filters_work(client):
    headers, resume, job = await setup_user_with_resume_and_job(client, "scoreapp@example.com")
    score = (
        await client.post("/api/ai/match-resume", headers=headers, json={"resume_id": resume["id"], "job_id": job["id"]})
    ).json()["match_score"]
    await client.post(
        "/api/applications",
        headers=headers,
        json={"job_id": job["id"], "status": "APPLIED", "applied_date": date.today().isoformat()},
    )

    listed = (await client.get("/api/applications", headers=headers)).json()
    assert listed["items"][0]["ai_match_score"] == score
    assert (await client.get(f"/api/applications?min_match={score}", headers=headers)).json()["total"] == 1
    assert (await client.get(f"/api/applications?min_match={min(100, score + 1)}", headers=headers)).json()["total"] == 0


async def test_match_requires_owned_resume_and_job(client):
    _, resume, job = await setup_user_with_resume_and_job(client, "owner-m@example.com")
    other = await signup(client, "other-m@example.com")
    response = await client.post("/api/ai/match-resume", headers=other, json={"resume_id": resume["id"], "job_id": job["id"]})
    assert response.status_code == 404


# ---------- endpoints with a fake AI provider ----------

async def test_match_uses_ai_summary_when_available(client):
    provider = FakeProvider(
        {"Write a short, honest summary": {"summary": "Strong backend fit.", "recommendations": ["Add Kubernetes if you have it."]}}
    )
    use_provider(provider)
    headers, resume, job = await setup_user_with_resume_and_job(client, "aisummary@example.com")
    body = (await client.post("/api/ai/match-resume", headers=headers, json={"resume_id": resume["id"], "job_id": job["id"]})).json()

    assert body["ai_status"] == "ai"
    assert body["ai_summary"] == "Strong backend fit."
    assert "Add Kubernetes if you have it." in body["recommendations"]
    assert provider.calls == 1


async def test_ai_outage_falls_back_to_rules(client):
    use_provider(FakeProvider(fail=True))
    headers, resume, job = await setup_user_with_resume_and_job(client, "outage@example.com")
    body = (await client.post("/api/ai/match-resume", headers=headers, json={"resume_id": resume["id"], "job_id": job["id"]})).json()
    assert body["ai_status"] == "fallback"
    assert body["match_score"] > 0


# ---------- bullet improvement and the no-invention guard ----------

def test_rule_based_rewrite_strengthens_weak_phrases():
    assert improvement_service.rule_based_rewrite("worked on backend APIs.") == "Developed backend APIs."


def test_guard_rejects_invented_numbers_and_skills():
    context = "Built backend APIs with Python."
    safe, _ = improvement_service.is_safe_rewrite("Built backend APIs.", "Built backend APIs with Python.", context)
    assert safe
    unsafe_number, warnings = improvement_service.is_safe_rewrite("Built APIs.", "Cut latency by 40%.", context)
    assert not unsafe_number and "numbers" in warnings[0]
    unsafe_skill, warnings = improvement_service.is_safe_rewrite("Built APIs.", "Built APIs using Kubernetes.", context)
    assert not unsafe_skill and "skills" in warnings[0]


async def test_improve_endpoint_uses_rules_without_ai(client):
    headers, resume, _ = await setup_user_with_resume_and_job(client, "improve@example.com")
    body = (
        await client.post("/api/ai/improve-resume", headers=headers, json={"resume_id": resume["id"], "bullets": ["Worked on backend APIs."]})
    ).json()
    assert body["ai_status"] == "fallback"
    assert body["suggestions"][0]["suggestion"] == "Developed backend APIs."
    assert body["suggestions"][0]["source"] == "rule_based"


async def test_improve_endpoint_rejects_ai_that_invents_metrics(client):
    use_provider(FakeProvider({"improve resume bullet points": {"suggestion": "Cut API latency by 40% using Kubernetes."}}))
    headers, resume, _ = await setup_user_with_resume_and_job(client, "guard@example.com")
    body = (
        await client.post("/api/ai/improve-resume", headers=headers, json={"resume_id": resume["id"], "bullets": ["Built backend APIs."]})
    ).json()
    suggestion = body["suggestions"][0]
    assert suggestion["suggestion"] is None
    assert suggestion["source"] == "rejected"
    assert suggestion["warnings"]


# ---------- interview prep and mock interviews ----------

async def test_interview_prep_creates_role_specific_questions(client):
    headers, _, job = await setup_user_with_resume_and_job(client, "prep@example.com")
    body = (await client.post("/api/ai/interview-questions", headers=headers, json={"job_id": job["id"], "count": 6})).json()

    assert body["ai_status"] == "fallback"
    categories = {q["category"] for q in body["questions"]}
    assert {"TECHNICAL", "PROJECT", "HR", "ROLE"} <= categories
    assert any("FastAPI" in q["question"] for q in body["questions"])
    assert all(q["key_points"] for q in body["questions"])
    assert all(q["suggested_answer"] is None for q in body["questions"])


async def test_ai_questions_are_validated_before_use(client):
    provider = FakeProvider(
        {
            "interview practice questions": {
                "questions": [
                    {"question": "Explain how FastAPI dependency injection works.", "category": "TECHNICAL",
                     "difficulty": "MEDIUM", "key_points": ["Depends()", "Scope"], "suggested_answer": "Use Depends."},
                    {"question": "Tell me about a project.", "category": "BOGUS", "difficulty": "EASY", "key_points": ["x"]},
                    {"question": "Why this company?", "category": "HR", "difficulty": "EASY", "key_points": ["research"]},
                    {"question": "What would you do in week one?", "category": "ROLE", "difficulty": "HARD", "key_points": ["learn"]},
                ]
            }
        }
    )
    use_provider(provider)
    headers, _, job = await setup_user_with_resume_and_job(client, "aiq@example.com")
    body = (await client.post("/api/ai/interview-questions", headers=headers, json={"job_id": job["id"], "count": 4})).json()

    assert body["ai_status"] == "ai"
    assert len(body["questions"]) == 3  # the invalid "BOGUS" category was dropped
    assert body["questions"][0]["suggested_answer"] == "Use Depends."


async def _question_id(client, headers, interview_id, position):
    state = (await client.get(f"/api/ai/mock-interview/{interview_id}", headers=headers)).json()
    return next(q["id"] for q in state["questions"] if q["position"] == position)


async def test_mock_interview_flow_scores_and_completes(client):
    headers, _, job = await setup_user_with_resume_and_job(client, "mock@example.com")
    start = (await client.post("/api/ai/mock-interview", headers=headers, json={"job_id": job["id"], "count": 3})).json()
    interview_id = start["interview_id"]
    assert start["total_questions"] == 3
    assert "key_points" not in start["question"]  # answers and key points stay hidden

    good = (
        "For example, I used FastAPI to build REST APIs for billing. I explained what the framework is used "
        "for, covered the trade-off between speed and complexity, and deployed with Docker for consistency."
    )
    first = (await client.post(
        f"/api/ai/mock-interview/{interview_id}/answer",
        headers=headers,
        json={"question_id": start["question"]["id"], "answer": good},
    )).json()
    assert first["completed"] is False
    # Without the hidden key points, a generic answer scores modestly; the detailed-vs-vague test checks ordering.
    assert first["evaluation"]["score"] >= 3
    assert first["next_question"] is not None

    repeat = await client.post(
        f"/api/ai/mock-interview/{interview_id}/answer",
        headers=headers,
        json={"question_id": start["question"]["id"], "answer": "again"},
    )
    assert repeat.status_code == 409

    last = None
    for _ in range(2):
        state = (await client.get(f"/api/ai/mock-interview/{interview_id}", headers=headers)).json()
        pending = next(q for q in state["questions"] if not q["answered"])
        last = (await client.post(
            f"/api/ai/mock-interview/{interview_id}/answer",
            headers=headers,
            json={"question_id": pending["id"], "answer": "I would clarify requirements first."},
        )).json()

    assert last["completed"] is True
    assert last["next_question"] is None
    assert last["average_score"] is not None
    final_state = (await client.get(f"/api/ai/mock-interview/{interview_id}", headers=headers)).json()
    assert final_state["status"] == "COMPLETED"
    assert final_state["answered"] == 3


async def test_detailed_answer_scores_higher_than_vague_one(client):
    headers, _, job = await setup_user_with_resume_and_job(client, "compare@example.com")

    vague_start = (await client.post("/api/ai/mock-interview", headers=headers, json={"job_id": job["id"], "count": 3})).json()
    vague = (await client.post(
        f"/api/ai/mock-interview/{vague_start['interview_id']}/answer",
        headers=headers,
        json={"question_id": vague_start["question"]["id"], "answer": "I am good at this."},
    )).json()["evaluation"]["score"]

    detailed_start = (await client.post("/api/ai/mock-interview", headers=headers, json={"job_id": job["id"], "count": 3})).json()
    detailed = (await client.post(
        f"/api/ai/mock-interview/{detailed_start['interview_id']}/answer",
        headers=headers,
        json={
            "question_id": detailed_start["question"]["id"],
            "answer": "For example, I built and deployed a FastAPI service with PostgreSQL. I explained what it is used for, "
                      "named a trade-off between speed and maintainability, and shared the outcome with my team.",
        },
    )).json()["evaluation"]["score"]
    assert detailed > vague


async def test_mock_interview_is_private_to_its_owner(client):
    headers, _, job = await setup_user_with_resume_and_job(client, "private-mock@example.com")
    interview_id = (await client.post("/api/ai/mock-interview", headers=headers, json={"job_id": job["id"], "count": 3})).json()["interview_id"]
    other = await signup(client, "snoop-mock@example.com")
    assert (await client.get(f"/api/ai/mock-interview/{interview_id}", headers=other)).status_code == 404
