from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.job import JobCreate, JobRead
from app.services import job_service

router = APIRouter()


async def _owned_job_or_404(db: AsyncSession, user: User, job_id: int):
    job = await job_service.get_owned_job(db, user.id, job_id)
    if job is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found.")
    return job


@router.get("", response_model=list[JobRead])
async def list_jobs(
    q: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await job_service.list_jobs(db, user.id, q, limit, offset)


@router.post("", response_model=JobRead, status_code=status.HTTP_201_CREATED)
async def create_job(payload: JobCreate, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await job_service.create_job(db, user.id, payload)


@router.get("/{job_id}", response_model=JobRead)
async def get_job(job_id: int, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await _owned_job_or_404(db, user, job_id)


@router.put("/{job_id}", response_model=JobRead)
async def update_job(
    job_id: int,
    payload: JobCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    job = await _owned_job_or_404(db, user, job_id)
    return await job_service.update_job(db, job, payload)


@router.delete("/{job_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def delete_job(job_id: int, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    job = await _owned_job_or_404(db, user, job_id)
    await job_service.delete_job(db, job)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
