from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.insights import CareerInsightsResponse
from app.services.ai import AIProvider, get_ai_provider
from app.services.insights_service import build_insights

router = APIRouter()


@router.get("", response_model=CareerInsightsResponse)
async def career_insights(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    provider: AIProvider = Depends(get_ai_provider),
):
    return await build_insights(db, user.id, provider, today=date.today())
