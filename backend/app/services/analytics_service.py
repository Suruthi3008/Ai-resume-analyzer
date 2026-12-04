"""Analytics computed from stored applications. Every metric has one definition, documented in the README."""
from collections import Counter
from datetime import date, timedelta
from statistics import mean

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.application import Application
from app.models.enums import INTERVIEW_STATUSES, RESPONDED_STATUSES, ApplicationStatus

INTERVIEW_REACHED = INTERVIEW_STATUSES | {ApplicationStatus.OFFER}
ASSESSMENT_REACHED = INTERVIEW_REACHED | {ApplicationStatus.ASSESSMENT}


async def load_applications(db: AsyncSession, user_id: int) -> list[Application]:
    return list((await db.scalars(select(Application).where(Application.user_id == user_id))).all())


def applied_on(application: Application) -> date:
    return application.applied_date or application.created_at.date()


def _rate(part: int, whole: int) -> float:
    return round(part / whole * 100, 1) if whole else 0.0


def _top(labels: list[str], limit: int) -> list[dict]:
    return [{"label": label, "count": count} for label, count in Counter(labels).most_common(limit)]


def _city(location: str | None) -> str:
    return location.split(",")[0].strip() if location and location.strip() else "Not specified"


def _bucket(day: date, granularity: str) -> str:
    if granularity == "week":
        return (day - timedelta(days=day.weekday())).isoformat()
    return day.strftime("%Y-%m")


def funnel_from_counts(counts: Counter) -> list[dict]:
    """Cumulative stages. Stage counts use each application's current status, because status history is not stored."""
    applied = sum(count for status, count in counts.items() if status != ApplicationStatus.SAVED)
    responded = sum(counts[status] for status in RESPONDED_STATUSES)
    assessment = sum(counts[status] for status in ASSESSMENT_REACHED)
    interview = sum(counts[status] for status in INTERVIEW_REACHED)
    return [
        {"stage": "Applied", "count": applied},
        {"stage": "Response", "count": responded},
        {"stage": "Assessment", "count": assessment},
        {"stage": "Interview", "count": interview},
        {"stage": "Offer", "count": counts[ApplicationStatus.OFFER]},
    ]


def compute_analytics(
    applications: list[Application], today: date, days: int | None = None, granularity: str = "month"
) -> dict:
    if days:
        since = today - timedelta(days=days)
        applications = [a for a in applications if applied_on(a) >= since]

    applied = [a for a in applications if a.status != ApplicationStatus.SAVED]
    counts = Counter(a.status for a in applications)
    responded = [a for a in applied if a.status in RESPONDED_STATUSES]
    interviewed = [a for a in applied if a.status in INTERVIEW_REACHED]
    offered = [a for a in applied if a.status == ApplicationStatus.OFFER]
    rejected = [a for a in applied if a.status == ApplicationStatus.REJECTED]

    response_days = [
        (a.responded_at.date() - applied_on(a)).days
        for a in applied
        if a.responded_at is not None and a.responded_at.date() >= applied_on(a)
    ]

    return {
        "range_days": days,
        "kpis": {
            "applications": len(applied),
            "response_rate": _rate(len(responded), len(applied)),
            "interview_rate": _rate(len(interviewed), len(applied)),
            "offer_rate": _rate(len(offered), len(applied)),
            "rejection_rate": _rate(len(rejected), len(applied)),
            "average_response_days": round(mean(response_days), 1) if response_days else None,
        },
        "funnel": funnel_from_counts(counts),
        "conversion": {
            "interview_from_response": _rate(len(interviewed), len(responded)),
            "offer_from_interview": _rate(len(offered), len(interviewed)),
        },
        "over_time": [
            {"period": period, "count": count}
            for period, count in sorted(Counter(_bucket(applied_on(a), granularity) for a in applied).items())
        ],
        "by_status": [{"status": status.value, "count": counts[status]} for status in ApplicationStatus],
        "by_role": _top([a.job.job_title for a in applied], 8),
        "by_location": _top([_city(a.job.location) for a in applied], 8),
    }
