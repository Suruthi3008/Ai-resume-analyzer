import io
from pathlib import Path

from docx import Document

from app.core.config import get_settings
from app.services import resume_parser

RESUME_TEXT = [
    "Alex Chen",
    "Summary",
    "Backend engineer who builds REST APIs with Python and FastAPI.",
    "Experience",
    "Developed RESTful APIs using Python and FastAPI for authentication and billing services.",
    "Deployed services with Docker and monitored PostgreSQL query performance.",
    "Projects",
    "Job board API built with FastAPI, PostgreSQL and Redis caching.",
    "Education",
    "B.Tech Information Technology, Anna University.",
]

DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def make_docx(lines: list[str]) -> bytes:
    document = Document()
    for line in lines:
        document.add_paragraph(line)
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


async def signup(client, email: str) -> dict[str, str]:
    response = await client.post(
        "/api/auth/register", json={"name": "Alex Chen", "email": email, "password": "StrongPass123"}
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


async def upload(client, headers, data: bytes, filename="resume.docx", mime=DOCX_MIME):
    return await client.post("/api/resumes/upload", headers=headers, files={"file": (filename, data, mime)})


async def test_upload_docx_extracts_skills_and_sections(client):
    headers = await signup(client, "resume@example.com")
    response = await upload(client, headers, make_docx(RESUME_TEXT))

    assert response.status_code == 201
    body = response.json()
    assert {"Python", "FastAPI", "Docker", "PostgreSQL", "Redis"} <= set(body["skills"])
    assert body["experience"] and "Docker" in body["experience"]
    assert body["projects"] and "Redis" in body["projects"]
    assert body["version"] == 1


async def test_storage_path_is_never_returned(client, isolated_dependencies):
    headers = await signup(client, "private@example.com")
    body = (await upload(client, headers, make_docx(RESUME_TEXT), filename="my cv.docx")).json()

    assert "file_path" not in body
    stored = list(Path(isolated_dependencies._base).rglob("*.docx"))
    assert len(stored) == 1
    assert "my cv" not in stored[0].name  # random name on disk, never the original


async def test_rejects_unsupported_type(client):
    headers = await signup(client, "type@example.com")
    response = await upload(client, headers, b"hello", filename="resume.txt", mime="text/plain")
    assert response.status_code == 415


async def test_rejects_fake_pdf(client):
    headers = await signup(client, "fakepdf@example.com")
    response = await upload(client, headers, b"<html>not a pdf</html>", filename="resume.pdf", mime="application/pdf")
    assert response.status_code == 422
    assert "valid PDF" in response.json()["detail"]


async def test_rejects_docx_that_is_not_a_zip(client):
    headers = await signup(client, "fakedocx@example.com")
    response = await upload(client, headers, b"plain text pretending to be docx" * 10)
    assert response.status_code == 422


async def test_rejects_oversized_file(client):
    headers = await signup(client, "big@example.com")
    limit = get_settings().max_resume_bytes
    response = await upload(client, headers, b"%PDF-" + b"0" * (limit + 10), filename="big.pdf", mime="application/pdf")
    assert response.status_code == 413
    assert "smaller than 5 MB" in response.json()["detail"]


async def test_rejects_document_without_readable_text(client):
    headers = await signup(client, "empty@example.com")
    response = await upload(client, headers, make_docx(["Hi"]))
    assert response.status_code == 422
    assert "enough text" in response.json()["detail"]


async def test_reupload_same_name_increments_version(client):
    headers = await signup(client, "version@example.com")
    await upload(client, headers, make_docx(RESUME_TEXT), filename="resume.docx")
    second = await upload(client, headers, make_docx(RESUME_TEXT), filename="resume.docx")
    assert second.json()["version"] == 2


async def test_list_get_and_delete_are_owner_scoped(client, isolated_dependencies):
    alice = await signup(client, "alice-cv@example.com")
    bob = await signup(client, "bob-cv@example.com")
    resume_id = (await upload(client, alice, make_docx(RESUME_TEXT))).json()["id"]

    assert len((await client.get("/api/resumes", headers=alice)).json()) == 1
    assert (await client.get("/api/resumes", headers=bob)).json() == []
    assert (await client.get(f"/api/resumes/{resume_id}", headers=bob)).status_code == 404
    assert (await client.delete(f"/api/resumes/{resume_id}", headers=bob)).status_code == 404

    assert (await client.delete(f"/api/resumes/{resume_id}", headers=alice)).status_code == 204
    assert list(Path(isolated_dependencies._base).rglob("*.docx")) == []


def test_split_sections_groups_known_headers():
    sections = resume_parser.split_sections("Summary\nBackend engineer.\nExperience:\nBuilt APIs.\nEducation\nBSc")
    assert sections["summary"] == "Backend engineer."
    assert sections["experience"] == "Built APIs."
    assert sections["education"] == "BSc"
