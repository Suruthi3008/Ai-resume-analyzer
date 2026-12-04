from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.resume import ResumeRead
from app.services import resume_service
from app.services.resume_parser import ResumeError
from app.services.storage import LocalFileStorage, get_storage

router = APIRouter()

ALLOWED_MIME_TYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",  # some browsers send this for DOCX; the content is still checked
}


@router.post("/upload", response_model=ResumeRead, status_code=status.HTTP_201_CREATED)
async def upload_resume(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    storage: LocalFileStorage = Depends(get_storage),
):
    mime = (file.content_type or "application/octet-stream").split(";")[0].strip().lower()
    if mime not in ALLOWED_MIME_TYPES:
        raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Upload a PDF or DOCX file.")

    # Read at most one byte over the limit so oversized files are rejected without loading them fully.
    data = await file.read(get_settings().max_resume_bytes + 1)
    try:
        return await resume_service.create_resume(db, storage, user, file.filename or "resume", data, mime)
    except ResumeError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from None


@router.get("", response_model=list[ResumeRead])
async def list_resumes(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await resume_service.list_resumes(db, user.id)


@router.get("/{resume_id}", response_model=ResumeRead)
async def get_resume(resume_id: int, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    resume = await resume_service.get_owned_resume(db, user.id, resume_id)
    if resume is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")
    return resume


@router.delete("/{resume_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_resume(
    resume_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    storage: LocalFileStorage = Depends(get_storage),
):
    resume = await resume_service.get_owned_resume(db, user.id, resume_id)
    if resume is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")
    await resume_service.delete_resume(db, storage, resume)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
