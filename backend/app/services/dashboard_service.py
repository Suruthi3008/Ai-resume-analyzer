from collections import Counter
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.application import Application
from app.models.enums import (
    INTERVIEW_STATUSES,
    RESPONDED_STATUSES,
    TERMINAL_STATUSES,
    ApplicationStatus,
)
from app.models.job import Job
from app.services.analytics_service import funnel_from_counts

TIMELINE_WEEKS = 8
UPCOMING_WINDOW_DAYS = 14
UPCOMING_LIMIT = 5


def _week_start(day: date) -> date:
    return day - timedelta(days=day.weekday())


async def build_summary(db: AsyncSession, user_id: int, today: date | None = None) -> dict:
    """All dashboard figures are computed from the user's stored applications."""
    today = today or date.today()

    rows = (
        await db.execute(
            select(Application.status, Application.applied_date, Application.created_at).where(
                Application.user_id == user_id
            )
        )
    ).all()

    counts = Counter(status for status, _, _ in rows)
    applied_total = sum(count for status, count in counts.items() if status != ApplicationStatus.SAVED)
    responded_total = sum(counts[status] for status in RESPONDED_STATUSES)

    stats = {
        "total_active": sum(count for status, count in counts.items() if status not in TERMINAL_STATUSES),
        "in_review": counts[ApplicationStatus.APPLIED] + counts[ApplicationStatus.ASSESSMENT],
        "interviews": sum(counts[status] for status in INTERVIEW_STATUSES),
        "offers": counts[ApplicationStatus.OFFER],
        # Share of applications (not saved) that received any response.
        "response_rate": round(responded_total / applied_total * 100, 1) if applied_total else 0.0,
    }

    pipeline = [{"status": status, "count": counts[status]} for status in ApplicationStatus]

    current_week = _week_start(today)
    weeks = [current_week - timedelta(weeks=offset) for offset in range(TIMELINE_WEEKS - 1, -1, -1)]
    buckets = {week: {"applications": 0, "interviews": 0} for week in weeks}
    for status, applied_date, created_at in rows:
        if status == ApplicationStatus.SAVED:
            continue
        week = _week_start(applied_date or created_at.date())
        if week in buckets:
            buckets[week]["applications"] += 1
            # "Interviews" counts applications currently at interview stage or beyond.
            if status in INTERVIEW_STATUSES or status == ApplicationStatus.OFFER:
                buckets[week]["interviews"] += 1
    timeline = [{"week_start": week, **buckets[week]} for week in weeks]

    horizon = today + timedelta(days=UPCOMING_WINDOW_DAYS)
    upcoming_stmt = (
        select(Application)
        .join(Job, Job.id == Application.job_id)
        .where(
            Application.user_id == user_id,
            Application.next_action_date.is_not(None),
            Application.next_action_date <= horizon,
            Application.status.not_in(list(TERMINAL_STATUSES)),
        )
        .order_by(Application.next_action_date.asc(), Application.id.asc())
        .limit(UPCOMING_LIMIT)
    )
    upcoming = []
    for app in (await db.scalars(upcoming_stmt)).all():
        upcoming.append(
            {
                "application_id": app.id,
                "company_name": app.job.company_name,
                "job_title": app.job.job_title,
                "status": app.status,
                "next_action": app.next_action,
                "next_action_date": app.next_action_date,
                "days_until": (app.next_action_date - today).days,
            }
        )

    return {
        "stats": stats,
        "pipeline": pipeline,
        "timeline": timeline,
        "upcoming_actions": upcoming,
        "funnel": funnel_from_counts(counts),
    }
