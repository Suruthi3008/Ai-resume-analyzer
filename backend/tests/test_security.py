import pytest
from pydantic import ValidationError
from starlette.requests import Request

from app.core.config import Settings, get_settings
from app.core.rate_limit import RateLimiter, client_ip, limiter
from app.main import app
from app.services.ai import get_ai_provider
from tests.fakes import FakeProvider
from tests.test_resumes import signup


def test_sliding_window_allows_then_blocks_then_recovers():
    limit = RateLimiter()
    assert all(limit.hit("k", 3, 60, now=t) for t in (0, 1, 2))
    assert limit.hit("k", 3, 60, now=3) is False
    assert limit.hit("k", 3, 60, now=61.5) is True  # the first hit has left the window


def test_disabled_limiter_never_blocks():
    limit = RateLimiter()
    limit.enabled = False
    assert all(limit.hit("k", 1, 60) for _ in range(5))


async def test_login_is_rate_limited_per_ip(client, monkeypatch):
    limiter.enabled = True
    monkeypatch.setattr(get_settings(), "rate_limit_auth_per_minute", 3)
    body = {"email": "nobody@example.com", "password": "WrongPass123"}
    for _ in range(3):
        assert (await client.post("/api/auth/login", json=body)).status_code == 401

    blocked = await client.post("/api/auth/login", json=body)
    assert blocked.status_code == 429
    assert blocked.headers["retry-after"] == "60"


async def test_ai_endpoints_are_rate_limited_per_user(client, monkeypatch):
    app.dependency_overrides[get_ai_provider] = lambda: FakeProvider(fail=True)
    limiter.enabled = True
    monkeypatch.setattr(get_settings(), "rate_limit_ai_per_minute", 2)
    headers = await signup(client, "ai-limit@example.com")
    job = (await client.post("/api/jobs", headers=headers, json={"company_name": "A", "job_title": "B"})).json()

    codes = []
    for _ in range(3):
        codes.append((await client.post("/api/ai/analyze-job", headers=headers, json={"job_id": job["id"]})).status_code)
    assert codes == [200, 200, 429]

    other = await signup(client, "ai-limit-other@example.com")
    assert (await client.post("/api/ai/analyze-job", headers=other, json={"job_id": job["id"]})).status_code == 404


def test_client_ip_ignores_forwarded_header_unless_trusted(monkeypatch):
    request = Request({"type": "http", "headers": [(b"x-forwarded-for", b"203.0.113.9, 10.0.0.1")], "client": ("10.0.0.1", 1)})
    monkeypatch.setattr(get_settings(), "trust_proxy_headers", False)
    assert client_ip(request) == "10.0.0.1"
    monkeypatch.setattr(get_settings(), "trust_proxy_headers", True)
    assert client_ip(request) == "203.0.113.9"


def test_production_refuses_weak_secret_and_insecure_cookies():
    with pytest.raises(ValidationError):
        Settings(environment="production", jwt_secret_key="short", cookie_secure=True)
    with pytest.raises(ValidationError):
        Settings(environment="production", jwt_secret_key="x" * 40, cookie_secure=False)
    assert Settings(environment="production", jwt_secret_key="x" * 40, cookie_secure=True).is_production


async def test_password_change_checks_current_password_and_revokes_sessions(client):
    headers = await signup(client, "pw@example.com")

    wrong = await client.post("/api/users/me/password", headers=headers,
                              json={"current_password": "Nope12345", "new_password": "NewPass1234"})
    assert wrong.status_code == 400

    weak = await client.post("/api/users/me/password", headers=headers,
                             json={"current_password": "StrongPass123", "new_password": "onlyletters"})
    assert weak.status_code == 422

    changed = await client.post("/api/users/me/password", headers=headers,
                                json={"current_password": "StrongPass123", "new_password": "NewPass1234"})
    assert changed.status_code == 204
    assert (await client.get("/api/users/me", headers=headers)).status_code == 401
    assert (await client.post("/api/auth/refresh")).status_code == 401

    assert (await client.post("/api/auth/login", json={"email": "pw@example.com", "password": "StrongPass123"})).status_code == 401
    assert (await client.post("/api/auth/login", json={"email": "pw@example.com", "password": "NewPass1234"})).status_code == 200
