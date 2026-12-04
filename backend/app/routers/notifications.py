from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.notification import NotificationPage, NotificationRead, ReadAllResult
from app.services import notification_service

router = APIRouter()


@router.get("", response_model=NotificationPage)
async def list_notifications(
    unread_only: bool = False,
    limit: int = Query(default=50, ge=1, le=200),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Reminders are generated when the list is loaded, so the user always sees what is due.
    await notification_service.sync_reminders(db, user.id)
    items, unread = await notification_service.list_notifications(db, user.id, unread_only, limit)
    return {"items": items, "unread_count": unread}


@router.patch("/{notification_id}/read", response_model=NotificationRead)
async def mark_read(notification_id: int, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await notification_service.mark_read(db, user.id, notification_id)


@router.post("/read-all", response_model=ReadAllResult)
async def mark_all_read(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return {"updated": await notification_service.mark_all_read(db, user.id)}
