from datetime import date, timedelta

from app.core.database import SessionLocal
from app.services import insights_service, notification_service
from app.services.analytics_service import funnel_from_counts
from tests.test_resumes import RESUME_TEXT, make_docx, signup, upload


async def job(client, headers, title="Backend Engineer", company="ABC", location="San Francisco, CA",
              required=None, preferred=None):
    response = await client.post("/api/jobs", headers=headers, json={
        "company_name": company,
        "job_title": title,
        "location": location,
        "required_skills": required if required is not None else ["Python"],
        "preferred_skills": preferred or [],
    })
    return response.json()


async def application(client, headers, job_id, status="APPLIED", applied=None, **extra):
    body = {"job_id": job_id, "status": status, **extra}
    body["applied_date"] = (applied or date.today()).isoformat() if status != "SAVED" else None
    return await client.post("/api/applications", headers=headers, json=body)


# ---------- analytics ----------

async def test_kpis_and_definitions(client):
    headers = await signup(client, "kpi@example.com")
    j = await job(client, headers)
    for status in ["SAVED", "APPLIED", "ASSESSMENT", "INTERVIEW", "OFFER", "REJECTED"]:
        await application(client, headers, j["id"], status=status)

    body = (await client.get("/api/analytics", headers=headers)).json()
    kpis = body["kpis"]
    assert kpis["applications"] == 5               # SAVED is excluded
    assert kpis["response_rate"] == 80.0           # ASSESSMENT, INTERVIEW, OFFER, REJECTED of 5
    assert kpis["interview_rate"] == 40.0          # INTERVIEW, OFFER of 5
    assert kpis["offer_rate"] == 20.0
    assert kpis["rejection_rate"] == 20.0
    assert body["conversion"] == {"interview_from_response": 50.0, "offer_from_interview": 50.0}
    stages = {stage["stage"]: stage["count"] for stage in body["funnel"]}
    # Assessment counts ASSESSMENT plus every later stage (INTERVIEW and OFFER).
    assert stages == {"Applied": 5, "Response": 4, "Assessment": 3, "Interview": 2, "Offer": 1}


async def test_average_response_days_uses_applied_and_responded_dates(client):
    headers = await signup(client, "response@example.com")
    j = await job(client, headers)
    created = (await application(client, headers, j["id"], status="APPLIED", applied=date.today() - timedelta(days=5))).json()
    await client.patch(f"/api/applications/{created['id']}", headers=headers, json={"status": "INTERVIEW"})

    kpis = (await client.get("/api/analytics", headers=headers)).json()["kpis"]
    assert kpis["average_response_days"] == 5.0


async def test_range_filter_excludes_older_applications(client):
    headers = await signup(client, "range@example.com")
    j = await job(client, headers)
    await application(client, headers, j["id"], status="APPLIED", applied=date.today() - timedelta(days=400))
    await application(client, headers, j["id"], status="APPLIED")

    assert (await client.get("/api/analytics", headers=headers)).json()["kpis"]["applications"] == 2
    assert (await client.get("/api/analytics?days=90", headers=headers)).json()["kpis"]["applications"] == 1


async def test_breakdowns_by_role_location_and_time(client):
    headers = await signup(client, "breakdown@example.com")
    sf = await job(client, headers, title="Backend Engineer", location="San Francisco, CA")
    remote = await job(client, headers, title="Backend Engineer", location="Remote")
    fe = await job(client, headers, title="Frontend Developer", location="San Francisco, CA")
    await application(client, headers, sf["id"])
    await application(client, headers, remote["id"])
    await application(client, headers, fe["id"])

    body = (await client.get("/api/analytics?granularity=week", headers=headers)).json()
    roles = {row["label"]: row["count"] for row in body["by_role"]}
    locations = {row["label"]: row["count"] for row in body["by_location"]}
    assert roles == {"Backend Engineer": 2, "Frontend Developer": 1}
    assert locations == {"San Francisco": 2, "Remote": 1}
    assert sum(point["count"] for point in body["over_time"]) == 3


def test_funnel_is_cumulative_by_current_status():
    from collections import Counter

    from app.models.enums import ApplicationStatus as S

    stages = funnel_from_counts(Counter({S.APPLIED: 1, S.ASSESSMENT: 1, S.INTERVIEW: 1, S.OFFER: 1, S.REJECTED: 1}))
    counts = [stage["count"] for stage in stages]
    assert counts == sorted(counts, reverse=True)  # a funnel never widens


async def test_dashboard_summary_includes_funnel(client):
    headers = await signup(client, "dashfunnel@example.com")
    j = await job(client, headers)
    await application(client, headers, j["id"], status="OFFER")
    body = (await client.get("/api/dashboard/summary", headers=headers)).json()
    assert [stage["stage"] for stage in body["funnel"]] == ["Applied", "Response", "Assessment", "Interview", "Offer"]
    assert body["funnel"][-1]["count"] == 1


# ---------- career insights ----------

def test_job_family_classification():
    assert insights_service.job_family("Senior Python Backend Developer") == "Backend"
    assert insights_service.job_family("Full Stack Platform Engineer") == "Full stack"
    assert insights_service.job_family("Data Engineer") == "Data and ML"
    assert insights_service.job_family("Office Manager") == "Other"


async def test_insights_are_empty_for_new_user(client):
    headers = await signup(client, "empty-insights@example.com")
    body = (await client.get("/api/career-insights", headers=headers)).json()
    assert body["insights"] == [] and body["total_applications"] == 0
    assert body["ai_status"] == "fallback"


async def test_insights_show_skill_demand_and_gaps(client):
    headers = await signup(client, "insights@example.com")
    await upload(client, headers, make_docx(RESUME_TEXT))  # resume has Python and FastAPI, not Kubernetes
    for index in range(3):
        j = await job(client, headers, title=f"Backend Engineer {index}", company=f"Co{index}",
                      required=["Python", "Kubernetes"])
        await application(client, headers, j["id"])

    body = (await client.get("/api/career-insights", headers=headers)).json()
    skills = {s["skill"]: s for s in body["skill_frequency"]}
    assert skills["Python"]["percent"] == 100.0
    assert skills["Kubernetes"]["in_resume"] is False
    assert skills["Python"]["in_resume"] is True
    assert "Kubernetes" in body["recommended_skills"]
    assert "Python" not in body["recommended_skills"]
    types = {item["type"] for item in body["insights"]}
    assert {"ROLE_FOCUS", "SKILL_DEMAND", "SKILL_GAP"} <= types
    assert any("Kubernetes appears in 100% of your target jobs" in item["text"] for item in body["insights"])
    assert body["role_recommendations"][0]["family"] == "Backend"


async def test_insights_with_ai_summary_use_facts_only(client):
    from app.main import app as fastapi_app
    from app.services.ai import get_ai_provider
    from tests.fakes import FakeProvider

    fastapi_app.dependency_overrides[get_ai_provider] = lambda: FakeProvider(
        {"career summary": {"summary": "You are focused on backend roles."}}
    )
    headers = await signup(client, "ai-insights@example.com")
    j = await job(client, headers)
    await application(client, headers, j["id"])
    body = (await client.get("/api/career-insights", headers=headers)).json()
    assert body["ai_status"] == "ai"
    assert body["ai_summary"] == "You are focused on backend roles."


# ---------- notifications ----------

async def test_interview_reminder_is_created_once(client):
    headers = await signup(client, "reminder@example.com")
    j = await job(client, headers)
    await application(client, headers, j["id"], status="INTERVIEW",
                      next_action="Prepare system design", next_action_date=(date.today() + timedelta(days=1)).isoformat())

    first = (await client.get("/api/notifications", headers=headers)).json()
    second = (await client.get("/api/notifications", headers=headers)).json()
    reminders = [n for n in second["items"] if n["type"] == "INTERVIEW_REMINDER"]
    assert len(reminders) == 1
    assert reminders[0]["title"] == "You have an interview tomorrow"
    assert len(first["items"]) == len(second["items"])
    assert second["unread_count"] == len(second["items"])


async def test_status_change_creates_notification(client):
    headers = await signup(client, "statusnote@example.com")
    j = await job(client, headers, company="Stripe")
    created = (await application(client, headers, j["id"], status="APPLIED")).json()
    await client.patch(f"/api/applications/{created['id']}", headers=headers, json={"status": "OFFER"})

    items = (await client.get("/api/notifications", headers=headers)).json()["items"]
    changes = [n for n in items if n["type"] == "STATUS_CHANGE"]
    assert changes and "Stripe" in changes[0]["title"]
    assert changes[0]["link"] == f"/applications/{created['id']}"


async def test_overdue_action_and_follow_up_reminders(client):
    headers = await signup(client, "due@example.com")
    user_id = (await client.get("/api/users/me", headers=headers)).json()["id"]
    j = await job(client, headers)
    await application(client, headers, j["id"], status="APPLIED",
                      next_action="Send thank-you note", next_action_date=(date.today() - timedelta(days=2)).isoformat())

    items = (await client.get("/api/notifications", headers=headers)).json()["items"]
    assert any(n["type"] == "TASK_DUE" and n["title"].startswith("Overdue") for n in items)

    async with SessionLocal() as session:
        future = date.today() + timedelta(days=8)
        added_first = await notification_service.sync_reminders(session, user_id, today=future)
        added_second = await notification_service.sync_reminders(session, user_id, today=future)
    assert added_first >= 1
    assert added_second == 0

    items = (await client.get("/api/notifications", headers=headers)).json()["items"]
    assert any(n["type"] == "FOLLOW_UP" and "Backend Engineer" not in n["title"] for n in items)


async def test_mark_read_and_read_all_are_owner_scoped(client):
    headers = await signup(client, "read@example.com")
    other = await signup(client, "read-other@example.com")
    j = await job(client, headers)
    created = (await application(client, headers, j["id"], status="APPLIED")).json()
    await client.patch(f"/api/applications/{created['id']}", headers=headers, json={"status": "OFFER"})

    page = (await client.get("/api/notifications", headers=headers)).json()
    target = page["items"][0]["id"]
    assert (await client.patch(f"/api/notifications/{target}/read", headers=other)).status_code == 404

    assert (await client.patch(f"/api/notifications/{target}/read", headers=headers)).json()["is_read"] is True
    read_all = (await client.post("/api/notifications/read-all", headers=headers)).json()
    assert read_all["updated"] >= 0
    unread = (await client.get("/api/notifications?unread_only=true", headers=headers)).json()
    assert unread["items"] == []
    assert unread["unread_count"] == 0
