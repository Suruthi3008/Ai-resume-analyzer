PASSWORD = "StrongPass123"


async def register(client, email="alex@example.com"):
    return await client.post(
        "/api/auth/register",
        json={"name": "Alex Chen", "email": email, "password": PASSWORD},
    )


async def test_register_returns_token_user_and_refresh_cookie(client):
    response = await register(client)

    assert response.status_code == 201
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["user"]["email"] == "alex@example.com"
    assert body["user"]["role"] == "USER"
    assert "password" not in body["user"]
    assert "refresh_token" in response.cookies


async def test_duplicate_email_is_rejected(client):
    await register(client)
    response = await register(client, email="ALEX@example.com")

    assert response.status_code == 409
    assert response.json()["detail"] == "An account with this email already exists."


async def test_weak_password_is_rejected(client):
    response = await client.post(
        "/api/auth/register",
        json={"name": "Alex", "email": "weak@example.com", "password": "onlyletters"},
    )
    assert response.status_code == 422


async def test_login_success(client):
    await register(client)
    response = await client.post("/api/auth/login", json={"email": "alex@example.com", "password": PASSWORD})

    assert response.status_code == 200
    assert response.json()["access_token"]


async def test_login_wrong_password_uses_generic_message(client):
    await register(client)
    response = await client.post("/api/auth/login", json={"email": "alex@example.com", "password": "WrongPass999"})

    assert response.status_code == 401
    assert response.json()["detail"] == "Email or password is incorrect."


async def test_login_unknown_email_uses_same_generic_message(client):
    response = await client.post("/api/auth/login", json={"email": "nobody@example.com", "password": PASSWORD})

    assert response.status_code == 401
    assert response.json()["detail"] == "Email or password is incorrect."


async def test_me_requires_authentication(client):
    response = await client.get("/api/users/me")
    assert response.status_code == 401


async def test_me_rejects_malformed_token(client):
    response = await client.get("/api/users/me", headers={"Authorization": "Bearer not-a-real-token"})
    assert response.status_code == 401


async def test_me_returns_current_user(client):
    token = (await register(client)).json()["access_token"]
    response = await client.get("/api/users/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 200
    assert response.json()["name"] == "Alex Chen"


async def test_update_profile(client):
    token = (await register(client)).json()["access_token"]
    response = await client.patch(
        "/api/users/me",
        headers={"Authorization": f"Bearer {token}"},
        json={"target_role": "Java Full Stack Developer", "location": "Chennai"},
    )

    assert response.status_code == 200
    assert response.json()["target_role"] == "Java Full Stack Developer"
    assert response.json()["location"] == "Chennai"


async def test_refresh_issues_new_access_token_from_cookie(client):
    await register(client)
    response = await client.post("/api/auth/refresh")

    assert response.status_code == 200
    assert response.json()["access_token"]


async def test_refresh_without_cookie_is_unauthorized(client):
    response = await client.post("/api/auth/refresh")
    assert response.status_code == 401


async def test_logout_revokes_access_and_refresh(client):
    token = (await register(client)).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    logout = await client.post("/api/auth/logout", headers=headers)
    assert logout.status_code == 204

    assert (await client.get("/api/users/me", headers=headers)).status_code == 401
    assert (await client.post("/api/auth/refresh")).status_code == 401


async def test_health_endpoint(client):
    response = await client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["database"] == "up"
