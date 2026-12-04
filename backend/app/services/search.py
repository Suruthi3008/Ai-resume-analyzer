"""Shared helpers for case-insensitive LIKE searches."""


def like_pattern(value: str) -> str:
    """Wrap user text in % signs and escape LIKE wildcards so users cannot inject patterns."""
    escaped = value.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"
