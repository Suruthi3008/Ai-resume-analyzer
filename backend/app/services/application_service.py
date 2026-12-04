import csv
import io
from dataclasses import dataclass
from datetime import UTC, date, datetime

from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFoundError
from app.models.application import Application
from app.models.enums import RESPONDED_STATUSES, ApplicationStatus, JobType, WorkMode
from app.models.job import Job
from app.models.resume_analysis import ResumeAnalysis
from app.schemas.application import ApplicationCreate, ApplicationUpdate
from app.services import job_service
from app.services.notification_service import add_notification
from app.services.search import like_pattern

SORT_COLUMNS = {
    "applied_date": Application.applied_date,
    "company": Job.company_name,
    "job_title": Job.job_title,
    "status": Application.status,
    "created_at": Application.created_at,
    "updated_at": Application.updated_at,
}


@dataclass
class ApplicationFilters:
    q: str | None = None
    statuses: list[ApplicationStatus] | None = None
    job_type: JobType | None = None
    work_mode: WorkMode | None = None
    applied_from: date | None = None
    applied_to: date | None = None
    skill: str | None = None
    min_match: int | None = None
    sort: str = "-updated_at"


def _conditions(user_id: int, f: ApplicationFilters) -> list:
    conditions = [Application.user_id == user_id]
    if f.q:
        pattern = like_pattern(f.q)
        conditions.append(
            or_(
                Job.company_name.ilike(pattern, escape="\\"),
                Job.job_title.ilike(pattern, escape="\\"),
                Job.location.ilike(pattern, escape="\\"),
                cast(Job.required_skills, String).ilike(pattern, escape="\\"),
            )
        )
    if f.skill:
        pattern = like_pattern(f.skill)
        conditions.append(
            or_(
                cast(Job.required_skills, String).ilike(pattern, escape="\\"),
                cast(Job.preferred_skills, String).ilike(pattern, escape="\\"),
            )
        )
    if f.statuses:
        conditions.append(Application.status.in_(f.statuses))
    if f.job_type:
        conditions.append(Job.job_type == f.job_type)
    if f.work_mode:
        conditions.append(Job.work_mode == f.work_mode)
    if f.min_match is not None:
        conditions.append(
            Application.job_id.in_(
                select(ResumeAnalysis.job_id).where(
                    ResumeAnalysis.user_id == user_id, ResumeAnalysis.match_score >= f.min_match
                )
            )
        )
    if f.applied_from:
        conditions.append(Application.applied_date >= f.applied_from)
    if f.applied_to:
        conditions.append(Application.applied_date <= f.applied_to)
    return conditions


def _order_by(sort: str):
    descending = sort.startswith("-")
    key = sort.lstrip("-")
    column = SORT_COLUMNS[key]
    expression = column.desc() if descending else column.asc()
    return expression.nulls_last() if key == "applied_date" else expression


async def list_applications(
    db: AsyncSession, user_id: int, filters: ApplicationFilters, limit: int, offset: int
) -> tuple[list[Application], int]:
    conditions = _conditions(user_id, filters)
    base = select(Application).join(Job, Job.id == Application.job_id).where(*conditions)

    total = await db.scalar(select(func.count()).select_from(base.subquery())) or 0
    stmt = base.order_by(_order_by(filters.sort), Application.id.desc()).limit(limit).offset(offset)
    items = list((await db.scalars(stmt)).all())
    scores = await best_match_scores(db, user_id, [item.job_id for item in items])
    for item in items:
        item.ai_match_score = scores.get(item.job_id)
    return items, total


async def best_match_scores(db: AsyncSession, user_id: int, job_ids: list[int]) -> dict[int, int]:
    """Highest match score the user has produced for each job."""
    if not job_ids:
        return {}
    stmt = (
        select(ResumeAnalysis.job_id, func.max(ResumeAnalysis.match_score))
        .where(ResumeAnalysis.user_id == user_id, ResumeAnalysis.job_id.in_(job_ids))
        .group_by(ResumeAnalysis.job_id)
    )
    return {job_id: score for job_id, score in (await db.execute(stmt)).all()}


async def get_owned_application(db: AsyncSession, user_id: int, application_id: int) -> Application | None:
    stmt = select(Application).where(Application.id == application_id, Application.user_id == user_id)
    return (await db.scalars(stmt)).first()


async def _reload(db: AsyncSession, user_id: int, application_id: int) -> Application:
    application = await get_owned_application(db, user_id, application_id)
    if application is None:
        raise NotFoundError("Application not found.")
    scores = await best_match_scores(db, user_id, [application.job_id])
    application.ai_match_score = scores.get(application.job_id)
    return application


async def create_application(db: AsyncSession, user_id: int, data: ApplicationCreate) -> Application:
    if data.job_id is not None:
        job = await job_service.get_owned_job(db, user_id, data.job_id)
        if job is None:
            raise NotFoundError("Job not found.")
    else:
        job = Job(user_id=user_id, **data.job.model_dump())
        db.add(job)
        await db.flush()

    applied = data.applied_date
    if applied is None and data.status != ApplicationStatus.SAVED:
        applied = date.today()

    application = Application(
        user_id=user_id,
        job_id=job.id,
        status=data.status,
        applied_date=applied,
        notes=data.notes,
        next_action=data.next_action,
        next_action_date=data.next_action_date,
    )
    if application.status in RESPONDED_STATUSES:
        application.responded_at = datetime.now(UTC)
    db.add(application)
    await db.commit()
    return await _reload(db, user_id, application.id)


async def update_application(
    db: AsyncSession, user_id: int, application: Application, data: ApplicationUpdate
) -> Application:
    previous_status = application.status
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(application, field, value)
    # Moving a saved application forward counts as applying today, unless a date was given.
    if application.status != ApplicationStatus.SAVED and application.applied_date is None:
        application.applied_date = date.today()
    if application.status in RESPONDED_STATUSES and application.responded_at is None:
        application.responded_at = datetime.now(UTC)
    if application.status != previous_status:
        label = application.status.value.replace("_", " ").capitalize()
        add_notification(
            db,
            user_id,
            title=f"Status updated: {application.job.company_name}",
            message=f"{application.job.job_title} is now marked as {label}.",
            type_="STATUS_CHANGE",
            link=f"/applications/{application.id}",
        )
    await db.commit()
    return await _reload(db, user_id, application.id)


async def delete_application(db: AsyncSession, application: Application) -> None:
    await db.delete(application)
    await db.commit()


FORMULA_PREFIXES = ("=", "+", "-", "@")


def _csv_safe(value: object) -> str:
    """Stop spreadsheet formula injection: a leading = + - or @ is neutralised with an apostrophe."""
    if value is None:
        return ""
    text = str(value)
    return "'" + text if text.startswith(FORMULA_PREFIXES) else text


EXPORT_HEADERS = [
    "Company", "Job title", "Location", "Job type", "Work mode", "Salary", "Status",
    "Applied date", "Next action", "Next action date", "Job URL", "Notes",
]


async def export_csv(db: AsyncSession, user_id: int) -> str:
    stmt = (
        select(Application)
        .join(Job, Job.id == Application.job_id)
        .where(Application.user_id == user_id)
        .order_by(Application.applied_date.desc().nulls_last(), Application.id.desc())
    )
    applications = (await db.scalars(stmt)).all()

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(EXPORT_HEADERS)
    for app in applications:
        job = app.job
        writer.writerow(
            [
                _csv_safe(job.company_name),
                _csv_safe(job.job_title),
                _csv_safe(job.location),
                _csv_safe(job.job_type.value if job.job_type else ""),
                _csv_safe(job.work_mode.value if job.work_mode else ""),
                _csv_safe(job.salary),
                _csv_safe(app.status.value),
                _csv_safe(app.applied_date.isoformat() if app.applied_date else ""),
                _csv_safe(app.next_action),
                _csv_safe(app.next_action_date.isoformat() if app.next_action_date else ""),
                _csv_safe(job.job_url),
                _csv_safe(app.notes),
            ]
        )
    return buffer.getvalue()
