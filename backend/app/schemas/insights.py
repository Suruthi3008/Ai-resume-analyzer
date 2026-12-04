from pydantic import BaseModel


class Insight(BaseModel):
    type: str
    text: str
    metric: float | None


class SkillFrequency(BaseModel):
    skill: str
    percent: float
    jobs: int
    in_resume: bool | None


class RoleRecommendation(BaseModel):
    family: str
    applications: int
    average_match: float | None


class Trend(BaseModel):
    last_4_weeks: int
    previous_4_weeks: int


class CareerInsightsResponse(BaseModel):
    total_jobs: int
    total_applications: int
    insights: list[Insight]
    skill_frequency: list[SkillFrequency]
    recommended_skills: list[str]
    role_recommendations: list[RoleRecommendation]
    trend: Trend
    ai_summary: str | None
    ai_status: str
    has_resume: bool
