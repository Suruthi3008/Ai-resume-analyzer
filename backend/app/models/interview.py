from datetime import datetime

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Interview(Base):
    """A prep session (PREP) or a timed practice interview (MOCK) for one job."""

    __tablename__ = "interviews"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    job_id: Mapped[int] = mapped_column(ForeignKey("jobs.id", ondelete="CASCADE"), index=True)
    interview_type: Mapped[str] = mapped_column(String(10))  # PREP | MOCK
    status: Mapped[str] = mapped_column(String(15), default="OPEN")  # OPEN | COMPLETED
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    questions: Mapped[list["InterviewQuestion"]] = relationship(
        order_by="InterviewQuestion.position", lazy="selectin", cascade="all, delete-orphan"
    )


class InterviewQuestion(Base):
    __tablename__ = "interview_questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    interview_id: Mapped[int] = mapped_column(ForeignKey("interviews.id", ondelete="CASCADE"), index=True)
    position: Mapped[int] = mapped_column(Integer)
    question: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(15))  # TECHNICAL | PROJECT | HR | ROLE
    difficulty: Mapped[str] = mapped_column(String(10))  # EASY | MEDIUM | HARD
    key_points: Mapped[list[str]] = mapped_column(JSON, default=lambda: [])
    suggested_answer: Mapped[str | None] = mapped_column(Text, nullable=True)
    user_answer: Mapped[str | None] = mapped_column(Text, nullable=True)
    score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    feedback: Mapped[dict | None] = mapped_column(JSON, nullable=True)
