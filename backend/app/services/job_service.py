from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ConflictError
from app.models.application import Application
from app.models.job import Job
from app.schemas.job import JobCreate
from app.services.search import like_pattern


async def list_jobs(db: AsyncSession, user_id: int, q: str | None, limit: int, offset: int) -> list[Job]:
    stmt = select(Job).where(Job.user_id == user_id)
    if q:
        pattern = like_pattern(q)
        stmt = stmt.where(or_(Job.company_name.ilike(pattern, escape="\\"), Job.job_title.ilike(pattern, escape="\\")))
    stmt = stmt.order_by(Job.updated_at.desc(), Job.id.desc()).limit(limit).offset(offset)
    return list((await db.scalars(stmt)).all())


async def get_owned_job(db: AsyncSession, user_id: int, job_id: int) -> Job | None:
    result = await db.scalars(select(Job).where(Job.id == job_id, Job.user_id == user_id))
    return result.first()


async def create_job(db: AsyncSession, user_id: int, data: JobCreate) -> Job:
    job = Job(user_id=user_id, **data.model_dump())
    db.add(job)
    await db.commit()
    await db.refresh(job)
    return job


async def update_job(db: AsyncSession, job: Job, data: JobCreate) -> Job:
    # PUT semantics: the payload replaces every editable field.
    for field, value in data.model_dump().items():
        setattr(job, field, value)
    await db.commit()
    await db.refresh(job)
    return job


async def delete_job(db: AsyncSession, job: Job) -> None:
    linked = await db.scalar(select(func.count(Application.id)).where(Application.job_id == job.id))
    if linked:
        raise ConflictError("This job has applications. Remove those applications first.")
    await db.delete(job)
    await db.commit()
