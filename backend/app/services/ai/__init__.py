from functools import lru_cache

from app.core.config import get_settings
from app.services.ai.base import AIProvider, AIUnavailableError
from app.services.ai.providers import build_provider


@lru_cache
def _cached_provider() -> AIProvider:
    return build_provider(get_settings())


def get_ai_provider() -> AIProvider:
    """FastAPI dependency. Tests override this to inject a fake provider."""
    return _cached_provider()


async def try_ai_json(provider: AIProvider, system: str, user: str) -> dict | None:
    """Call the provider and return None on any failure, so callers can fall back to rules."""
    if not provider.is_configured:
        return None
    try:
        return await provider.complete_json(system, user)
    except AIUnavailableError:
        return None


def clip(text: str, limit: int) -> str:
    """Truncate untrusted text before it goes into a prompt."""
    return text if len(text) <= limit else text[:limit]


__all__ = ["AIProvider", "AIUnavailableError", "get_ai_provider", "try_ai_json", "clip"]
