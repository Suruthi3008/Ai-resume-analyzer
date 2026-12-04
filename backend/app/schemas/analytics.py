from pydantic import BaseModel

from app.models.enums import ApplicationStatus


class Kpis(BaseModel):
    applications: int
    response_rate: float
    interview_rate: float
    offer_rate: float
    rejection_rate: float
    average_response_days: float | None


class FunnelStage(BaseModel):
    stage: str
    count: int


class Conversion(BaseModel):
    interview_from_response: float
    offer_from_interview: float


class PeriodCount(BaseModel):
    period: str
    count: int


class StatusCount(BaseModel):
    status: ApplicationStatus
    count: int


class LabelCount(BaseModel):
    label: str
    count: int


class AnalyticsResponse(BaseModel):
    range_days: int | None
    kpis: Kpis
    funnel: list[FunnelStage]
    conversion: Conversion
    over_time: list[PeriodCount]
    by_status: list[StatusCount]
    by_role: list[LabelCount]
    by_location: list[LabelCount]
