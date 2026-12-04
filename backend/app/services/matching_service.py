"""Explainable resume-to-job match score.

The score is computed from fixed rules, so it is reproducible and can be explained. AI, when
available, only adds a written summary. It never changes the number.

Weights: skills 50, keywords 15, experience 20, projects 15 (total 100).
"""
import re
from collections import Counter
from dataclasses import dataclass, field

from app.services.skills_catalog import display_name, find_skills, skill_keys

WEIGHTS = {"skills": 50.0, "keywords": 15.0, "experience": 20.0, "projects": 15.0}
PREFERRED_WEIGHT = 0.5  # a preferred skill counts half as much as a required one

STOPWORDS = frozenset(
    """
    a an and are as at be been but by can for from has have if in into is it its of on or our
    that the their this to was we were will with you your who what when where which while using
    use used work working team teams role job candidate experience years year strong ability
    skills skill good great new also more most other such than then there these those about over
    must should would could able across within including etc through per each both any all
    """.split()
)
_TOKEN_RE = re.compile(r"[a-z][a-z0-9+#.]{2,}")
_NUMBER_RE = re.compile(r"\d+(?:\.\d+)?")


@dataclass
class MatchResult:
    score: int
    breakdown: dict[str, float]
    matched_skills: list[str]
    missing_skills: list[str]
    keyword_matches: list[str]
    missing_keywords: list[str]
    experience_match: str
    project_match: str
    has_experience_section: bool
    has_projects_section: bool
    has_numbers: bool
    notes: list[str] = field(default_factory=list)


def significant_tokens(text: str | None) -> list[str]:
    if not text:
        return []
    tokens = []
    for raw in _TOKEN_RE.findall(text.lower()):
        token = raw.strip(".")
        if len(token) >= 3 and token not in STOPWORDS:
            tokens.append(token)
    return tokens


def top_keywords(description: str | None, limit: int = 25) -> list[str]:
    counts = Counter(significant_tokens(description))
    return [word for word, _ in counts.most_common(limit)]


def score_match(
    required_skills: list[str],
    preferred_skills: list[str],
    description: str | None,
    resume_text: str,
    resume_skills: list[str],
    experience: str | None,
    projects: str | None,
) -> MatchResult:
    notes: list[str] = []
    required = skill_keys(required_skills)
    preferred = [k for k in skill_keys(preferred_skills) if k not in required]
    resume_keys = set(skill_keys(resume_skills))
    resume_words = set(significant_tokens(resume_text))

    # Skills (50)
    required_hits = [k for k in required if k in resume_keys]
    preferred_hits = [k for k in preferred if k in resume_keys]
    total_weight = len(required) + PREFERRED_WEIGHT * len(preferred)
    if total_weight:
        earned = len(required_hits) + PREFERRED_WEIGHT * len(preferred_hits)
        skills_points = WEIGHTS["skills"] * earned / total_weight
    else:
        skills_points = WEIGHTS["skills"] * 0.5
        notes.append("The job lists no skills, so skill matching uses a neutral score.")
    matched_keys = required_hits + preferred_hits
    missing_keys = [k for k in required if k not in resume_keys]

    # Keywords (15)
    keywords = top_keywords(description)
    if keywords:
        keyword_matches = [w for w in keywords if w in resume_words]
        missing_keywords = [w for w in keywords if w not in resume_words][:8]
        keyword_points = WEIGHTS["keywords"] * len(keyword_matches) / len(keywords)
    else:
        keyword_matches, missing_keywords = [], []
        keyword_points = WEIGHTS["keywords"] * 0.5
        notes.append("The job has no description, so keyword matching uses a neutral score.")

    # Experience (20)
    has_experience = bool(experience and experience.strip())
    if has_experience:
        experience_words = set(significant_tokens(experience))
        if keywords:
            overlap = sum(1 for w in keywords if w in experience_words)
            denominator = max(1, min(8, len(keywords)))
            experience_points = 10.0 + 10.0 * min(1.0, overlap / denominator)
            experience_match = f"Experience section found; {overlap} job terms appear in it."
        else:
            experience_points = 10.0
            experience_match = "Experience section found."
    else:
        experience_points = 0.0
        experience_match = "No experience section detected."

    # Projects (15)
    has_projects = bool(projects and projects.strip())
    if has_projects:
        project_keys = set(skill_keys(find_skills(projects)))
        mentions = len(project_keys & set(matched_keys))
        target = min(3, len(matched_keys)) or 1
        projects_points = 7.5 + 7.5 * min(1.0, mentions / target)
        project_match = f"Projects section found; {mentions} matched skills appear in it."
    else:
        projects_points = 0.0
        project_match = "No projects section detected."

    breakdown = {
        "skills": round(skills_points, 1),
        "keywords": round(keyword_points, 1),
        "experience": round(experience_points, 1),
        "projects": round(projects_points, 1),
    }
    score = min(100, round(sum(breakdown.values())))

    return MatchResult(
        score=score,
        breakdown=breakdown,
        matched_skills=[display_name(k) for k in matched_keys],
        missing_skills=[display_name(k) for k in missing_keys],
        keyword_matches=keyword_matches[:8],
        missing_keywords=missing_keywords,
        experience_match=experience_match,
        project_match=project_match,
        has_experience_section=has_experience,
        has_projects_section=has_projects,
        has_numbers=bool(_NUMBER_RE.search(resume_text)),
        notes=notes,
    )


def build_recommendations(result: MatchResult) -> list[str]:
    """Rule-based advice. Every item says 'if you have it' so the user is never pushed to claim skills."""
    recommendations: list[str] = []
    for skill in result.missing_skills[:4]:
        recommendations.append(
            f"Add evidence of {skill} (a project, course, or work task) if you have it. Do not claim it otherwise."
        )
    if result.missing_keywords and result.breakdown["keywords"] < 0.6 * WEIGHTS["keywords"]:
        recommendations.append(
            "Use the job's own terms where they truthfully apply: " + ", ".join(result.missing_keywords[:5]) + "."
        )
    if not result.has_projects_section:
        recommendations.append("Add a projects section that names the tools you used and one measurable outcome.")
    if not result.has_experience_section:
        recommendations.append("Add an experience section with dated roles and bullet points.")
    if not result.has_numbers:
        recommendations.append("Quantify outcomes where true (scale, time saved, users affected).")
    if result.score >= 80:
        recommendations.append("Your profile is a strong match. Tailor the summary line to this role.")
    return recommendations
