from app.services.ai.base import AIUnavailableError


class FakeProvider:
    """Stands in for a real provider. Each response is keyed by a phrase that appears in the system prompt."""

    name = "fake"

    def __init__(self, responses: dict | None = None, fail: bool = False):
        self.responses = responses or {}
        self.fail = fail
        self.calls = 0

    @property
    def is_configured(self) -> bool:
        return True

    async def complete_json(self, system: str, user: str) -> dict:
        self.calls += 1
        if self.fail:
            raise AIUnavailableError("simulated outage")
        for key, value in self.responses.items():
            if key in system:
                return value
        raise AIUnavailableError("no canned response")
