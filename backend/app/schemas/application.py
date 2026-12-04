from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.enums import ApplicationStatus
from app.schemas.job import JobCreate, JobRead, clean_optional


def _not_in_future(value: date | None) -> date | None:
    if value is not None and value > date.today():
        raise ValueError("Date cannot be in the future.")
    return value


class ApplicationCreate(BaseModel):
    """Create an application for an existing job (job_id) or for a new job (job). Exactly one is required."""

    job_id: int | None = None
    job: JobCreate | None = None
    status: ApplicationStatus = ApplicationStatus.SAVED
    applied_date: date | None = None
    notes: str | None = Field(default=None, max_length=5000)
    next_action: str | None = Field(default=None, max_length=255)
    next_action_date: date | None = None

    @model_validator(mode="after")
    def _exactly_one_job_source(self) -> "ApplicationCreate":
        if (self.job_id is None) == (self.job is None):
            raise ValueError("Provide either job_id or job details, not both.")
        return self

    @field_validator("applied_date")
    @classmethod
    def _applied_not_future(cls, value: date | None) -> date | None:
        return _not_in_future(value)

    @field_validator("notes", "next_action")
    @classmethod
    def _optional_text(cls, value: str | None) -> str | None:
        return clean_optional(value)


class ApplicationUpdate(BaseModel):
    status: ApplicationStatus | None = None
    applied_date: date | None = None
    notes: str | None = Field(default=None, max_length=5000)
    next_action: str | None = Field(default=None, max_length=255)
    next_action_date: date | None = None

    @field_validator("status")
    @classmethod
    def _status_required(cls, value: ApplicationStatus | None) -> ApplicationStatus | None:
        if value is None:
            raise ValueError("Status cannot be empty.")
        return value

    @field_validator("applied_date")
    @classmethod
    def _applied_not_future(cls, value: date | None) -> date | None:
        return _not_in_future(value)

    @field_validator("notes", "next_action")
    @classmethod
    def _optional_text(cls, value: str | None) -> str | None:
        return clean_optional(value)


class ApplicationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    job_id: int
    status: ApplicationStatus
    applied_date: date | None
    notes: str | None
    next_action: str | None
    next_action_date: date | None
    created_at: datetime
    updated_at: datetime
    job: JobRead
    ai_match_score: int | None = None


class ApplicationPage(BaseModel):
    items: list[ApplicationRead]
    total: int
    limit: int
    offset: int
