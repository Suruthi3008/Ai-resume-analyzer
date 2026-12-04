from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.enums import ApplicationStatus, JobType, WorkMode
from app.models.user import User
from app.schemas.application import ApplicationCreate, ApplicationPage, ApplicationRead, ApplicationUpdate
from app.services import application_service
from app.services.application_service import ApplicationFilters

router = APIRouter()

SORT_PATTERN = r"^-?(applied_date|company|job_title|status|created_at|updated_at)$"


async def _owned_application_or_404(db: AsyncSession, user: User, application_id: int):
    application = await application_service.get_owned_application(db, user.id, application_id)
    if application is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")
    return application


@router.get("", response_model=ApplicationPage)
async def list_applications(
    q: str | None = Query(default=None, max_length=100),
    status_filter: list[ApplicationStatus] | None = Query(default=None, alias="status"),
    job_type: JobType | None = None,
    work_mode: WorkMode | None = None,
    applied_from: date | None = None,
    applied_to: date | None = None,
    skill: str | None = Query(default=None, max_length=50),
    min_match: int | None = Query(default=None, ge=0, le=100),
    sort: str = Query(default="-updated_at", pattern=SORT_PATTERN),
    limit: int = Query(default=50, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    filters = ApplicationFilters(
        q=q,
        statuses=status_filter,
        job_type=job_type,
        work_mode=work_mode,
        applied_from=applied_from,
        applied_to=applied_to,
        skill=skill,
        min_match=min_match,
        sort=sort,
    )
    items, total = await application_service.list_applications(db, user.id, filters, limit, offset)
    return {"items": items, "total": total, "limit": limit, "offset": offset}


@router.get("/export", response_class=Response)
async def export_applications(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    csv_text = await application_service.export_csv(db, user.id)
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="applications.csv"'},
    )


@router.post("", response_model=ApplicationRead, status_code=status.HTTP_201_CREATED)
async def create_application(
    payload: ApplicationCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await application_service.create_application(db, user.id, payload)


@router.get("/{application_id}", response_model=ApplicationRead)
async def get_application(application_id: int, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await _owned_application_or_404(db, user, application_id)


@router.patch("/{application_id}", response_model=ApplicationRead)
async def update_application(
    application_id: int,
    payload: ApplicationUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    application = await _owned_application_or_404(db, user, application_id)
    return await application_service.update_application(db, user.id, application, payload)


@router.delete("/{application_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def delete_application(application_id: int, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    application = await _owned_application_or_404(db, user, application_id)
    await application_service.delete_application(db, application)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
