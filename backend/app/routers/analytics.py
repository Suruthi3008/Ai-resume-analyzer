from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.analytics import AnalyticsResponse
from app.services.analytics_service import compute_analytics, load_applications

router = APIRouter()


@router.get("", response_model=AnalyticsResponse)
async def analytics(
    days: int | None = Query(default=None, ge=7, le=3650, description="Only include applications from the last N days"),
    granularity: str = Query(default="month", pattern="^(week|month)$"),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    applications = await load_applications(db, user.id)
    return compute_analytics(applications, date.today(), days=days, granularity=granularity)
