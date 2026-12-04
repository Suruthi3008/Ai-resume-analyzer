"""In-memory sliding-window rate limiting.

Limits are per process. With several workers or replicas, move the counters to Redis.
Auth endpoints are limited per client IP. AI endpoints are limited per signed-in user,
because AI calls cost money and that is what needs protecting.
"""
import threading
import time
from collections import defaultdict, deque

from fastapi import Depends, HTTPException, Request, status

from app.core.config import get_settings
from app.core.deps import get_current_user
from app.models.user import User

WINDOW_SECONDS = 60
TOO_MANY = "Too many requests. Please wait a minute and try again."


class RateLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()
        self.enabled = True

    def hit(self, key: str, limit: int, window_seconds: int = WINDOW_SECONDS, now: float | None = None) -> bool:
        """Record a request. Returns False when the key is already at its limit."""
        if not self.enabled:
            return True
        current = time.monotonic() if now is None else now
        cutoff = current - window_seconds
        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= limit:
                return False
            bucket.append(current)
            return True

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


limiter = RateLimiter()


def client_ip(request: Request) -> str:
    if get_settings().trust_proxy_headers:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _enforce(key: str, limit: int) -> None:
    if not limiter.hit(key, limit):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=TOO_MANY,
            headers={"Retry-After": str(WINDOW_SECONDS)},
        )


def limit_by_ip(scope: str, limit_name: str):
    """Route dependency: limit by client IP. limit_name is an attribute of Settings."""

    async def dependency(request: Request) -> None:
        if limiter.enabled:
            _enforce(f"{scope}:ip:{client_ip(request)}", getattr(get_settings(), limit_name))

    return dependency


def limit_by_user(scope: str, limit_name: str):
    """Route dependency: limit by signed-in user. Reuses FastAPI's per-request auth lookup."""

    async def dependency(user: User = Depends(get_current_user)) -> None:
        if limiter.enabled:
            _enforce(f"{scope}:user:{user.id}", getattr(get_settings(), limit_name))

    return dependency
