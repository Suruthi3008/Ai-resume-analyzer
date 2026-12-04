"""Skill vocabulary used to detect skills in resumes and job descriptions.

Matching is deliberately conservative: a term must appear as a whole token, so "Java" does not
match "JavaScript" and "C++" is supported. Ambiguous English words (for example "Go") are excluded.
"""
import re

# canonical name -> aliases that map to it
CATALOG: dict[str, list[str]] = {
    "Python": [],
    "Java": [],
    "JavaScript": ["js"],
    "TypeScript": ["ts"],
    "C++": [],
    "C#": [],
    "Kotlin": [],
    "SQL": [],
    "HTML": [],
    "CSS": [],
    "React": ["react.js", "reactjs"],
    "Angular": [],
    "Vue.js": ["vue"],
    "Node.js": ["node", "nodejs", "node.js"],
    "Spring Boot": ["springboot", "spring"],
    "Spring Security": [],
    "Hibernate": [],
    "FastAPI": [],
    "Django": [],
    "Flask": [],
    "SQLAlchemy": [],
    "Pydantic": [],
    "Alembic": [],
    "Celery": [],
    "REST API": ["rest", "restful", "rest apis", "rest api"],
    "GraphQL": [],
    "MySQL": [],
    "PostgreSQL": ["postgres", "postgresql"],
    "MongoDB": ["mongo"],
    "Redis": [],
    "Elasticsearch": [],
    "Docker": [],
    "Kubernetes": ["k8s"],
    "AWS": ["amazon web services"],
    "Azure": [],
    "Google Cloud": ["gcp"],
    "Terraform": [],
    "Nginx": [],
    "Git": [],
    "GitHub Actions": [],
    "Jenkins": [],
    "CI/CD": ["cicd"],
    "Linux": [],
    "Tailwind CSS": ["tailwind"],
    "Bootstrap": [],
    "Kafka": [],
    "RabbitMQ": [],
    "Microservices": [],
    "JWT": [],
    "OAuth": [],
    "Pytest": [],
    "JUnit": [],
    "Maven": [],
    "Gradle": [],
    "Jest": [],
    "Selenium": [],
    "Machine Learning": ["ml"],
    "TensorFlow": [],
    "PyTorch": [],
    "Pandas": [],
    "NumPy": [],
    "Agile": [],
    "Scrum": [],
    "Figma": [],
    "Rust": [],
}

_ALIAS_TO_CANONICAL: dict[str, str] = {}
for _canonical, _aliases in CATALOG.items():
    _ALIAS_TO_CANONICAL[_canonical.lower()] = _canonical
    for _alias in _aliases:
        _ALIAS_TO_CANONICAL[_alias.lower()] = _canonical

_PATTERNS: list[tuple[str, re.Pattern[str]]] = []
for _term, _canonical in _ALIAS_TO_CANONICAL.items():
    _pattern = re.compile(r"(?<![A-Za-z0-9+#.])" + re.escape(_term) + r"(?![A-Za-z0-9+#])", re.IGNORECASE)
    _PATTERNS.append((_canonical, _pattern))


def normalize(name: str) -> str:
    """Stable key for comparing skills: lowercase, aliases resolved to the canonical name."""
    cleaned = " ".join(name.strip().split()).lower()
    return _ALIAS_TO_CANONICAL.get(cleaned, cleaned)


def display_name(name: str) -> str:
    """Human-friendly name. Catalog skills use their canonical spelling; others keep the user's text."""
    cleaned = " ".join(name.strip().split())
    canonical = _ALIAS_TO_CANONICAL.get(cleaned.lower())
    return canonical if canonical else cleaned


def find_skills(text: str | None) -> list[str]:
    """Canonical skill names mentioned in free text, in catalog order, without duplicates."""
    if not text:
        return []
    found: list[str] = []
    for canonical, pattern in _PATTERNS:
        if canonical not in found and pattern.search(text):
            found.append(canonical)
    return found


def skill_keys(skills: list[str] | None) -> list[str]:
    """Unique normalized keys, keeping the first occurrence order."""
    seen: list[str] = []
    for skill in skills or []:
        key = normalize(skill)
        if key and key not in seen:
            seen.append(key)
    return seen
