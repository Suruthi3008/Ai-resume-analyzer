"""Concrete providers. API keys are sent in headers, never in URLs, so they do not reach logs."""
from typing import Any

import httpx

from app.core.config import Settings
from app.services.ai.base import AIUnavailableError, parse_json_object

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
GEMINI_URL_TEMPLATE = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
DEFAULT_MODELS = {"groq": "llama-3.3-70b-versatile", "gemini": "gemini-2.0-flash"}


class NullProvider:
    """Used when no provider is configured. Every call fails fast, and callers fall back to rules."""

    name = "none"

    @property
    def is_configured(self) -> bool:
        return False

    async def complete_json(self, system: str, user: str) -> dict[str, Any]:
        raise AIUnavailableError("AI is not configured.")


class GroqProvider:
    name = "groq"

    def __init__(self, api_key: str, model: str, timeout: float):
        self._api_key = api_key
        self._model = model
        self._timeout = timeout

    @property
    def is_configured(self) -> bool:
        return True

    async def complete_json(self, system: str, user: str) -> dict[str, Any]:
        payload = {
            "model": self._model,
            "temperature": 0.2,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
        }
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                response = await client.post(
                    GROQ_URL, json=payload, headers={"Authorization": f"Bearer {self._api_key}"}
                )
        except httpx.HTTPError as exc:
            raise AIUnavailableError("AI provider is unreachable.") from exc
        if response.status_code >= 400:
            raise AIUnavailableError(f"AI provider returned status {response.status_code}.")
        try:
            content = response.json()["choices"][0]["message"]["content"]
        except (KeyError, IndexError, ValueError) as exc:
            raise AIUnavailableError("AI provider returned an unexpected payload.") from exc
        return parse_json_object(content)


class GeminiProvider:
    name = "gemini"

    def __init__(self, api_key: str, model: str, timeout: float):
        self._api_key = api_key
        self._model = model
        self._timeout = timeout

    @property
    def is_configured(self) -> bool:
        return True

    async def complete_json(self, system: str, user: str) -> dict[str, Any]:
        payload = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": [{"text": user}]}],
            "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"},
        }
        url = GEMINI_URL_TEMPLATE.format(model=self._model)
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                response = await client.post(url, json=payload, headers={"x-goog-api-key": self._api_key})
        except httpx.HTTPError as exc:
            raise AIUnavailableError("AI provider is unreachable.") from exc
        if response.status_code >= 400:
            print("GEMINI STATUS:", response.status_code, response.text[:300])
            raise AIUnavailableError(f"AI provider returned status {response.status_code}.")
        try:
            content = response.json()["candidates"][0]["content"]["parts"][0]["text"]
        except (KeyError, IndexError, ValueError) as exc:
            raise AIUnavailableError("AI provider returned an unexpected payload.") from exc
        return parse_json_object(content)


def build_provider(settings: Settings):
    """Pick the provider from settings. A blank provider or key means the app runs in rule-based mode."""
    provider = (settings.ai_provider or "").strip().lower()
    api_key = (settings.ai_api_key or "").strip()
    if not provider or not api_key:
        return NullProvider()
    model = settings.ai_model or DEFAULT_MODELS.get(provider, "")
    if provider == "groq":
        return GroqProvider(api_key, model, settings.ai_timeout_seconds)
    if provider == "gemini":
        return GeminiProvider(api_key, model, settings.ai_timeout_seconds)
    return NullProvider()
