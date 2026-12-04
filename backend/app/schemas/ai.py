from pydantic import BaseModel, Field, field_validator


class AIStatus:
    AI = "ai"          # AI wrote the text
    FALLBACK = "fallback"  # rules wrote the text (AI not configured or unavailable)


class JobAnalysisRequest(BaseModel):
    job_id: int


class JobAnalysisResponse(BaseModel):
    job_id: int
    detected_skills: list[str]
    keywords: list[str]
    summary: str | None
    ai_status: str


class MatchRequest(BaseModel):
    resume_id: int
    job_id: int


class MatchResponse(BaseModel):
    analysis_id: int
    match_score: int
    breakdown: dict[str, float]
    matched_skills: list[str]
    missing_skills: list[str]
    keyword_matches: list[str]
    experience_match: str
    project_match: str
    recommendations: list[str]
    ai_summary: str | None
    notes: list[str]
    ai_status: str


class ImproveRequest(BaseModel):
    resume_id: int
    bullets: list[str] = Field(min_length=1, max_length=10)

    @field_validator("bullets")
    @classmethod
    def _clean(cls, bullets: list[str]) -> list[str]:
        cleaned = [b.strip() for b in bullets if b.strip()]
        if not cleaned:
            raise ValueError("Provide at least one bullet point.")
        if any(len(b) > 400 for b in cleaned):
            raise ValueError("Each bullet must be 400 characters or fewer.")
        return cleaned


class BulletSuggestion(BaseModel):
    original: str
    suggestion: str | None
    source: str  # ai | rule_based | unchanged | rejected
    warnings: list[str]


class ImproveResponse(BaseModel):
    suggestions: list[BulletSuggestion]
    ai_status: str
    disclaimer: str


class QuestionRequest(BaseModel):
    job_id: int
    count: int = Field(default=8, ge=3, le=12)


class QuestionRead(BaseModel):
    id: int
    position: int
    question: str
    category: str
    difficulty: str
    key_points: list[str]
    suggested_answer: str | None


class InterviewPrepResponse(BaseModel):
    interview_id: int
    job_id: int
    questions: list[QuestionRead]
    ai_status: str


class MockStartRequest(BaseModel):
    job_id: int
    count: int = Field(default=5, ge=3, le=10)


class PromptRead(BaseModel):
    """A mock-interview question shown to the candidate. Key points and suggested answers stay hidden."""

    id: int
    position: int
    question: str
    category: str
    difficulty: str


class MockStartResponse(BaseModel):
    interview_id: int
    total_questions: int
    question: PromptRead
    disclaimer: str


class AnswerRequest(BaseModel):
    question_id: int
    answer: str = Field(min_length=1, max_length=4000)


class Evaluation(BaseModel):
    score: int
    strengths: list[str]
    weaknesses: list[str]
    improvement: str
    source: str


class AnswerResponse(BaseModel):
    evaluation: Evaluation
    completed: bool
    next_question: PromptRead | None
    average_score: float | None
    disclaimer: str


class MockQuestionState(BaseModel):
    id: int
    position: int
    question: str
    category: str
    difficulty: str
    answered: bool
    score: int | None


class MockStateResponse(BaseModel):
    interview_id: int
    status: str
    total_questions: int
    answered: int
    average_score: float | None
    questions: list[MockQuestionState]
    disclaimer: str
