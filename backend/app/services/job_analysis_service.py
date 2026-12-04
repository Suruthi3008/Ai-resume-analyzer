from app.models.job import Job
from app.services.matching_service import top_keywords
from app.services.skills_catalog import find_skills, normalize


def analyze_job(job: Job) -> dict:
    """Deterministic job analysis: skills mentioned in the description that the user has not listed."""
    listed = {normalize(s) for s in (job.required_skills or []) + (job.preferred_skills or [])}
    detected = [skill for skill in find_skills(job.description) if normalize(skill) not in listed]
    return {
        "detected_skills": detected,
        "keywords": top_keywords(job.description, limit=10),
    }
