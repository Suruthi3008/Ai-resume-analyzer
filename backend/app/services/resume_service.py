from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models.resume import Resume
from app.models.user import User
from app.services import resume_parser, skills_catalog
from app.services.storage import LocalFileStorage


async def list_resumes(db: AsyncSession, user_id: int) -> list[Resume]:
    stmt = select(Resume).where(Resume.user_id == user_id).order_by(Resume.created_at.desc(), Resume.id.desc())
    return list((await db.scalars(stmt)).all())


async def get_owned_resume(db: AsyncSession, user_id: int, resume_id: int) -> Resume | None:
    return (await db.scalars(select(Resume).where(Resume.id == resume_id, Resume.user_id == user_id))).first()


async def create_resume(
    db: AsyncSession,
    storage: LocalFileStorage,
    user: User,
    filename: str,
    data: bytes,
    mime_type: str,
) -> Resume:
    max_bytes = get_settings().max_resume_bytes
    if len(data) == 0:
        raise resume_parser.ResumeError("The file is empty.")
    if len(data) > max_bytes:
        raise resume_parser.ResumeError(
            f"Resume must be smaller than {max_bytes // (1024 * 1024)} MB.", status_code=413
        )

    extension = resume_parser.detect_extension(data, filename)
    text = resume_parser.extract_text(data, extension)
    sections = resume_parser.split_sections(text)
    skills = skills_catalog.find_skills(text)

    # Version increments when the same file name is uploaded again.
    previous_max = await db.scalar(
        select(func.max(Resume.version)).where(Resume.user_id == user.id, Resume.file_name == filename)
    )

    storage_key = storage.save(user.id, extension, data)
    resume = Resume(
        user_id=user.id,
        file_name=filename[:255],
        file_path=storage_key,
        file_size=len(data),
        mime_type=mime_type[:100],
        parsed_text=text,
        skills=skills,
        experience=sections.get("experience"),
        education=sections.get("education"),
        projects=sections.get("projects"),
        version=(previous_max or 0) + 1,
    )
    db.add(resume)
    await db.commit()
    await db.refresh(resume)
    return resume


async def delete_resume(db: AsyncSession, storage: LocalFileStorage, resume: Resume) -> None:
    key = resume.file_path
    await db.delete(resume)
    await db.commit()
    storage.delete(key)
