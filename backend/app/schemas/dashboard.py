from datetime import date

from pydantic import BaseModel

from app.models.enums import ApplicationStatus


class DashboardStats(BaseModel):
    total_active: int
    in_review: int
    interviews: int
    offers: int
    response_rate: float


class PipelineCount(BaseModel):
    status: ApplicationStatus
    count: int


class TimelinePoint(BaseModel):
    week_start: date
    applications: int
    interviews: int


class UpcomingAction(BaseModel):
    application_id: int
    company_name: str
    job_title: str
    status: ApplicationStatus
    next_action: str | None
    next_action_date: date
    days_until: int


class FunnelStage(BaseModel):
    stage: str
    count: int


class DashboardSummary(BaseModel):
    stats: DashboardStats
    pipeline: list[PipelineCount]
    timeline: list[TimelinePoint]
    upcoming_actions: list[UpcomingAction]
    funnel: list[FunnelStage]
