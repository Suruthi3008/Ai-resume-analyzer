import csv
import io
from datetime import date, timedelta


async def signup(client, email: str, name: str = "Alex Chen") -> dict[str, str]:
    response = await client.post(
        "/api/auth/register",
        json={"name": name, "email": email, "password": "StrongPass123"},
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def job_payload(company="ABC Technologies", title="Senior Python Backend Developer", skills=None, **extra):
    return {
        "company_name": company,
        "job_title": title,
        "location": "San Francisco, CA",
        "job_url": "https://example.com/jobs/1",
        "salary": "$165k-$198k",
        "job_type": "FULL_TIME",
        "work_mode": "REMOTE",
        "description": "Build APIs",
        "required_skills": skills if skills is not None else ["Python", "FastAPI", "PostgreSQL"],
        "preferred_skills": ["AWS"],
        **extra,
    }


async def create_application(client, headers, company="ABC Technologies", status="APPLIED", applied=None, skills=None, **extra):
    body = {
        "job": job_payload(company=company, skills=skills),
        "status": status,
        "applied_date": (applied or date.today()).isoformat() if status != "SAVED" else None,
        **extra,
    }
    return await client.post("/api/applications", json=body, headers=headers)


# ---------- jobs ----------

async def test_job_crud_and_ownership(client):
    alice = await signup(client, "alice@example.com")
    bob = await signup(client, "bob@example.com", name="Bob Lee")

    created = await client.post("/api/jobs", json=job_payload(), headers=alice)
    assert created.status_code == 201
    job_id = created.json()["id"]
    assert created.json()["required_skills"] == ["Python", "FastAPI", "PostgreSQL"]

    assert (await client.get(f"/api/jobs/{job_id}", headers=bob)).status_code == 404

    updated = await client.put(f"/api/jobs/{job_id}", json=job_payload(company="Stripe"), headers=alice)
    assert updated.status_code == 200
    assert updated.json()["company_name"] == "Stripe"


async def test_job_url_must_be_http(client):
    headers = await signup(client, "url@example.com")
    response = await client.post("/api/jobs", json=job_payload(job_url="javascript:alert(1)"), headers=headers)
    assert response.status_code == 422


async def test_skills_are_deduplicated_case_insensitively(client):
    headers = await signup(client, "skills@example.com")
    response = await client.post("/api/jobs", json=job_payload(skills=["Python", " python ", "", "Docker"]), headers=headers)
    assert response.json()["required_skills"] == ["Python", "Docker"]


async def test_cannot_delete_job_with_applications(client):
    headers = await signup(client, "conflict@example.com")
    application = (await create_application(client, headers)).json()

    response = await client.delete(f"/api/jobs/{application['job_id']}", headers=headers)
    assert response.status_code == 409


# ---------- applications ----------

async def test_create_application_with_new_job(client):
    headers = await signup(client, "create@example.com")
    response = await create_application(client, headers, status="ASSESSMENT")

    assert response.status_code == 201
    body = response.json()
    assert body["status"] == "ASSESSMENT"
    assert body["job"]["company_name"] == "ABC Technologies"
    assert body["applied_date"] == date.today().isoformat()


async def test_create_application_requires_exactly_one_job_source(client):
    headers = await signup(client, "source@example.com")
    neither = await client.post("/api/applications", json={"status": "SAVED"}, headers=headers)
    both = await client.post(
        "/api/applications",
        json={"job_id": 1, "job": job_payload(), "status": "SAVED"},
        headers=headers,
    )
    assert neither.status_code == 422
    assert both.status_code == 422


async def test_cannot_attach_application_to_another_users_job(client):
    alice = await signup(client, "owner@example.com")
    bob = await signup(client, "intruder@example.com")
    job = (await client.post("/api/jobs", json=job_payload(), headers=alice)).json()

    response = await client.post(
        "/api/applications", json={"job_id": job["id"], "status": "SAVED"}, headers=bob
    )
    assert response.status_code == 404


async def test_future_applied_date_is_rejected(client):
    headers = await signup(client, "future@example.com")
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    response = await create_application(client, headers, applied=date.today() + timedelta(days=1))
    assert response.status_code == 422
    assert tomorrow  # sanity


async def test_users_only_see_their_own_applications(client):
    alice = await signup(client, "list-a@example.com")
    bob = await signup(client, "list-b@example.com")
    await create_application(client, alice, company="Stripe")

    alice_list = (await client.get("/api/applications", headers=alice)).json()
    bob_list = (await client.get("/api/applications", headers=bob)).json()
    assert alice_list["total"] == 1
    assert bob_list["total"] == 0


async def test_other_users_application_is_not_readable_or_editable(client):
    alice = await signup(client, "private-a@example.com")
    bob = await signup(client, "private-b@example.com")
    app_id = (await create_application(client, alice)).json()["id"]

    assert (await client.get(f"/api/applications/{app_id}", headers=bob)).status_code == 404
    assert (await client.patch(f"/api/applications/{app_id}", json={"status": "OFFER"}, headers=bob)).status_code == 404
    assert (await client.delete(f"/api/applications/{app_id}", headers=bob)).status_code == 404


async def test_status_change_and_invalid_status(client):
    headers = await signup(client, "status@example.com")
    app_id = (await create_application(client, headers, status="APPLIED")).json()["id"]

    moved = await client.patch(f"/api/applications/{app_id}", json={"status": "INTERVIEW"}, headers=headers)
    assert moved.status_code == 200
    assert moved.json()["status"] == "INTERVIEW"

    invalid = await client.patch(f"/api/applications/{app_id}", json={"status": "ARCHIVED"}, headers=headers)
    assert invalid.status_code == 422

    null_status = await client.patch(f"/api/applications/{app_id}", json={"status": None}, headers=headers)
    assert null_status.status_code == 422


async def test_saved_application_gets_applied_date_when_moved_forward(client):
    headers = await signup(client, "saved@example.com")
    app_id = (await create_application(client, headers, status="SAVED")).json()["id"]
    assert (await client.get(f"/api/applications/{app_id}", headers=headers)).json()["applied_date"] is None

    moved = await client.patch(f"/api/applications/{app_id}", json={"status": "APPLIED"}, headers=headers)
    assert moved.json()["applied_date"] == date.today().isoformat()


async def test_list_filters_search_status_and_skill(client):
    headers = await signup(client, "filters@example.com")
    await create_application(client, headers, company="Stripe", status="INTERVIEW", skills=["Go", "Kafka"])
    await create_application(client, headers, company="Datadog", status="APPLIED", skills=["Python"])
    await create_application(client, headers, company="Figma", status="SAVED", skills=["React"])

    by_search = (await client.get("/api/applications?q=stripe", headers=headers)).json()
    assert [item["job"]["company_name"] for item in by_search["items"]] == ["Stripe"]

    by_status = (await client.get("/api/applications?status=APPLIED&status=SAVED", headers=headers)).json()
    assert by_status["total"] == 2

    by_skill = (await client.get("/api/applications?skill=python", headers=headers)).json()
    assert by_skill["total"] == 1
    assert by_skill["items"][0]["job"]["company_name"] == "Datadog"


async def test_list_sort_and_pagination(client):
    headers = await signup(client, "sort@example.com")
    await create_application(client, headers, company="Bravo")
    await create_application(client, headers, company="Alpha")
    await create_application(client, headers, company="Charlie")

    sorted_list = (await client.get("/api/applications?sort=company&limit=2", headers=headers)).json()
    assert sorted_list["total"] == 3
    assert [item["job"]["company_name"] for item in sorted_list["items"]] == ["Alpha", "Bravo"]

    second_page = (await client.get("/api/applications?sort=company&limit=2&offset=2", headers=headers)).json()
    assert [item["job"]["company_name"] for item in second_page["items"]] == ["Charlie"]


async def test_invalid_sort_is_rejected(client):
    headers = await signup(client, "badsort@example.com")
    response = await client.get("/api/applications?sort=password_hash", headers=headers)
    assert response.status_code == 422


async def test_delete_application(client):
    headers = await signup(client, "delete@example.com")
    app_id = (await create_application(client, headers)).json()["id"]

    assert (await client.delete(f"/api/applications/{app_id}", headers=headers)).status_code == 204
    assert (await client.get(f"/api/applications/{app_id}", headers=headers)).status_code == 404


async def test_csv_export_neutralises_formula_injection(client):
    headers = await signup(client, "export@example.com")
    await create_application(client, headers, company="=HYPERLINK(\"http://evil\")")

    response = await client.get("/api/applications/export", headers=headers)
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    rows = list(csv.reader(io.StringIO(response.text)))
    assert rows[0][:2] == ["Company", "Job title"]
    assert rows[1][0].startswith("'=HYPERLINK")


# ---------- dashboard ----------

async def test_dashboard_summary_metrics(client):
    headers = await signup(client, "dash@example.com")
    today = date.today()
    await create_application(client, headers, company="A", status="SAVED")
    await create_application(client, headers, company="B", status="APPLIED")
    await create_application(client, headers, company="C", status="ASSESSMENT")
    await create_application(
        client,
        headers,
        company="D",
        status="INTERVIEW",
        next_action="Prepare system design",
        next_action_date=(today + timedelta(days=2)).isoformat(),
    )
    await create_application(client, headers, company="E", status="OFFER")
    await create_application(client, headers, company="F", status="REJECTED")

    summary = (await client.get("/api/dashboard/summary", headers=headers)).json()
    stats = summary["stats"]

    assert stats["total_active"] == 5          # everything except REJECTED / WITHDRAWN
    assert stats["in_review"] == 2             # APPLIED + ASSESSMENT
    assert stats["interviews"] == 1
    assert stats["offers"] == 1
    assert stats["response_rate"] == 80.0      # 4 responded out of 5 applied (SAVED excluded)

    pipeline = {row["status"]: row["count"] for row in summary["pipeline"]}
    assert pipeline["SAVED"] == 1 and pipeline["REJECTED"] == 1

    assert sum(point["applications"] for point in summary["timeline"]) == 5
    assert len(summary["timeline"]) == 8

    assert len(summary["upcoming_actions"]) == 1
    assert summary["upcoming_actions"][0]["days_until"] == 2


async def test_dashboard_is_scoped_to_user(client):
    alice = await signup(client, "dash-a@example.com")
    bob = await signup(client, "dash-b@example.com")
    await create_application(client, alice, status="OFFER")

    bob_summary = (await client.get("/api/dashboard/summary", headers=bob)).json()
    assert bob_summary["stats"]["offers"] == 0
    assert bob_summary["stats"]["response_rate"] == 0.0
