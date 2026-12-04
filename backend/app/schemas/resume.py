from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ResumeRead(BaseModel):
    """Resume metadata and parsed fields. The storage key and raw path are never exposed."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    file_name: str
    file_size: int
    mime_type: str
    skills: list[str]
    experience: str | None
    education: str | None
    projects: str | None
    version: int
    created_at: datetime
    updated_at: datetime
