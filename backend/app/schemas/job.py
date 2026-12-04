from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import JobType, WorkMode

MAX_SKILLS_PER_LIST = 40
MAX_SKILL_LENGTH = 50


def clean_optional(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip()
    return value or None


def clean_url(value: str | None) -> str | None:
    value = clean_optional(value)
    if value is not None and not value.lower().startswith(("http://", "https://")):
        raise ValueError("Job URL must start with http:// or https://.")
    return value


def clean_skills(values: list[str]) -> list[str]:
    """Trim, drop blanks, and remove duplicates (case-insensitive) while keeping the first spelling."""
    seen: set[str] = set()
    result: list[str] = []
    for raw in values:
        skill = raw.strip()
        if not skill:
            continue
        if len(skill) > MAX_SKILL_LENGTH:
            raise ValueError(f"Each skill must be {MAX_SKILL_LENGTH} characters or fewer.")
        key = skill.lower()
        if key not in seen:
            seen.add(key)
            result.append(skill)
    if len(result) > MAX_SKILLS_PER_LIST:
        raise ValueError(f"A skill list can contain at most {MAX_SKILLS_PER_LIST} skills.")
    return result


class JobCreate(BaseModel):
    """Full job payload. Used for POST /api/jobs, PUT /api/jobs/{id}, and nested inside applications."""

    company_name: str = Field(min_length=1, max_length=150)
    job_title: str = Field(min_length=1, max_length=150)
    location: str | None = Field(default=None, max_length=150)
    job_url: str | None = Field(default=None, max_length=500)
    salary: str | None = Field(default=None, max_length=100)
    job_type: JobType | None = None
    work_mode: WorkMode | None = None
    description: str | None = Field(default=None, max_length=10000)
    required_skills: list[str] = Field(default_factory=list)
    preferred_skills: list[str] = Field(default_factory=list)

    @field_validator("company_name", "job_title")
    @classmethod
    def _required_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field is required.")
        return value

    @field_validator("location", "salary", "description")
    @classmethod
    def _optional_text(cls, value: str | None) -> str | None:
        return clean_optional(value)

    @field_validator("job_url")
    @classmethod
    def _url(cls, value: str | None) -> str | None:
        return clean_url(value)

    @field_validator("required_skills", "preferred_skills")
    @classmethod
    def _skills(cls, values: list[str]) -> list[str]:
        return clean_skills(values)


class JobRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_name: str
    job_title: str
    location: str | None
    job_url: str | None
    salary: str | None
    job_type: JobType | None
    work_mode: WorkMode | None
    description: str | None
    required_skills: list[str]
    preferred_skills: list[str]
    created_at: datetime
    updated_at: datetime
