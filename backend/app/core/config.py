"""Application settings loaded from environment variables (and .env locally)."""
from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_SECRET_PLACEHOLDER = "change-me-in-development"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "JobPilot AI"
    environment: str = "development"  # development | test | production

    database_url: str = "postgresql+asyncpg://postgres:308197@localhost:5432/jobpilot"

    jwt_secret_key: str = DEV_SECRET_PLACEHOLDER
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7
    cookie_secure: bool = False  # set true when served over HTTPS

    cors_origins: list[str] = ["http://localhost:5173"]
    # Only enable when the app sits behind a trusted reverse proxy (for example nginx in Docker).
    # Otherwise clients could spoof X-Forwarded-For and bypass per-IP rate limits.
    trust_proxy_headers: bool = False

    rate_limit_enabled: bool = True
    rate_limit_auth_per_minute: int = 10
    rate_limit_ai_per_minute: int = 20

    # AI is optional. When ai_provider is blank, AI features return a friendly "not configured" response.
    ai_provider: str | None = None
    ai_api_key: str | None = None
    ai_model: str | None = None
    ai_timeout_seconds: float = 20.0

    # Resume storage. Files are stored outside any public folder under random names.
    upload_dir: str = "./uploads"
    max_resume_bytes: int = 5 * 1024 * 1024

    @model_validator(mode="after")
    def _enforce_production_settings(self) -> "Settings":
        if self.environment == "production":
            if self.jwt_secret_key == DEV_SECRET_PLACEHOLDER or len(self.jwt_secret_key) < 32:
                raise ValueError("JWT_SECRET_KEY must be set to a random string of at least 32 characters in production.")
            if not self.cookie_secure:
                raise ValueError("COOKIE_SECURE must be true in production.")
        return self

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
