"""Provider-agnostic AI interface. The rest of the app depends on this, never on a vendor SDK."""
import json
from typing import Any, Protocol


class AIUnavailableError(Exception):
    """The AI provider is missing, unreachable, rate-limited, or returned unusable output."""


class AIProvider(Protocol):
    name: str

    @property
    def is_configured(self) -> bool: ...

    async def complete_json(self, system: str, user: str) -> dict[str, Any]:
        """Return a parsed JSON object from the model. Raise AIUnavailableError on any failure."""
        ...


def parse_json_object(content: str) -> dict[str, Any]:
    try:
        data = json.loads(content)
    except (TypeError, ValueError) as exc:
        raise AIUnavailableError("AI returned malformed JSON.") from exc
    if not isinstance(data, dict):
        raise AIUnavailableError("AI returned an unexpected response shape.")
    return data
