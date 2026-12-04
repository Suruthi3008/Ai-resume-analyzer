"""Notifications: status-change events are written when they happen. Reminders are generated when
the notifications list is loaded, and dedupe keys stop the same reminder being created twice."""
from datetime import date

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFoundError
from app.models.application import Application
from app.models.enums import INTERVIEW_STATUSES, TERMINAL_STATUSES, ApplicationStatus
from app.models.notification import Notification
from app.services.ai.providers import NullProvider

FOLLOW_UP_AFTER_DAYS = 7


def add_notification(db: AsyncSession, user_id: int, title: str, message: str, type_: str,
                     link: str | None = None, dedupe_key: str | None = None) -> Notification:
    notification = Notification(
        user_id=user_id,
        title=title[:150],
        message=message[:1000],
        type=type_,
        link=link,
        dedupe_key=dedupe_key,
        is_read=False,
    )
    db.add(notification)
    return notification


def _when(delta: int) -> str:
    return "today" if delta == 0 else "tomorrow"


async def sync_reminders(db: AsyncSession, user_id: int, today: date | None = None) -> int:
    """Create any reminders that are due and not yet created. Returns how many were added."""
    today = today or date.today()
    applications = list(
        (await db.scalars(select(Application).where(Application.user_id == user_id))).all()
    )
    existing = set(
        (
            await db.scalars(
                select(Notification.dedupe_key).where(
                    Notification.user_id == user_id, Notification.dedupe_key.is_not(None)
                )
            )
        ).all()
    )
    added = 0

    def create(key: str, title: str, message: str, type_: str, link: str | None) -> None:
        nonlocal added
        if key in existing:
            return
        existing.add(key)
        add_notification(db, user_id, title, message, type_, link=link, dedupe_key=key)
        added += 1

    for app in applications:
        job = app.job
        company = job.company_name
        link = f"/applications/{app.id}"

        if app.next_action_date and app.status not in TERMINAL_STATUSES:
            delta = (app.next_action_date - today).days
            if app.status in INTERVIEW_STATUSES and delta in (0, 1):
                details = f" Next: {app.next_action}." if app.next_action else ""
                create(
                    f"interview:{app.id}:{app.next_action_date.isoformat()}",
                    f"You have an interview {_when(delta)}",
                    f"{job.job_title} at {company}.{details}",
                    "INTERVIEW_REMINDER",
                    link,
                )
            elif app.status not in INTERVIEW_STATUSES and delta in (0, 1):
                create(
                    f"task:{app.id}:{app.next_action_date.isoformat()}",
                    f"Action due {_when(delta)}: {company}",
                    app.next_action or f"Follow up on {job.job_title}.",
                    "TASK_DUE",
                    link,
                )
            elif delta < 0:
                create(
                    f"overdue:{app.id}:{app.next_action_date.isoformat()}",
                    f"Overdue: {company}",
                    f"{app.next_action or 'Follow-up'} was due {-delta} day{'s' if delta != -1 else ''} ago.",
                    "TASK_DUE",
                    link,
                )

        if app.status in (ApplicationStatus.APPLIED, ApplicationStatus.ASSESSMENT):
            idle_days = (today - app.updated_at.date()).days
            if idle_days >= FOLLOW_UP_AFTER_DAYS:
                year, week, _ = today.isocalendar()
                create(
                    f"followup:{app.id}:{year}-W{week:02d}",
                    f"Follow up with {company}",
                    f"You haven't followed up with {company} for {idle_days} days.",
                    "FOLLOW_UP",
                    link,
                )

    from app.services import insights_service  # imported here to avoid a circular import

    insights = await insights_service.build_insights(db, user_id, NullProvider(), today=today)
    if insights["insights"]:
        top = insights["insights"][0]
        year, week, _ = today.isocalendar()
        create(
            f"insight:{year}-W{week:02d}:{top['type']}",
            "New career insight",
            top["text"],
            "AI_INSIGHT",
            "/career-insights",
        )

    if added:
        await db.commit()
    return added


async def list_notifications(db: AsyncSession, user_id: int, unread_only: bool, limit: int) -> tuple[list[Notification], int]:
    stmt = select(Notification).where(Notification.user_id == user_id)
    if unread_only:
        stmt = stmt.where(Notification.is_read.is_(False))
    stmt = stmt.order_by(Notification.created_at.desc(), Notification.id.desc()).limit(limit)
    items = list((await db.scalars(stmt)).all())
    unread = await db.scalar(
        select(func.count(Notification.id)).where(Notification.user_id == user_id, Notification.is_read.is_(False))
    )
    return items, unread or 0


async def mark_read(db: AsyncSession, user_id: int, notification_id: int) -> Notification:
    notification = (
        await db.scalars(select(Notification).where(Notification.id == notification_id, Notification.user_id == user_id))
    ).first()
    if notification is None:
        raise NotFoundError("Notification not found.")
    notification.is_read = True
    await db.commit()
    return notification


async def mark_all_read(db: AsyncSession, user_id: int) -> int:
    result = await db.execute(
        update(Notification).where(Notification.user_id == user_id, Notification.is_read.is_(False)).values(is_read=True)
    )
    await db.commit()
    return result.rowcount or 0
