"""FastAPI dependencies: current user lookup and role-based authorization."""
from collections.abc import Callable, Coroutine
from typing import Any

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import decode_token
from app.models.user import User, UserRole
from app.services import user_service

SESSION_EXPIRED_MESSAGE = "Your session has expired. Please sign in again."
_bearer = HTTPBearer(auto_error=False)


def unauthorized(detail: str = SESSION_EXPIRED_MESSAGE) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: AsyncSession = Depends(get_db),
) -> User:
    if credentials is None:
        raise unauthorized()
    try:
        payload = decode_token(credentials.credentials, "access")
    except jwt.PyJWTError:
        raise unauthorized() from None

    user = await user_service.get_by_id(db, int(payload["sub"]))
    if user is None or user.token_version != payload.get("tv"):
        raise unauthorized()
    return user


def require_role(*roles: UserRole) -> Callable[..., Coroutine[Any, Any, User]]:
    """Dependency factory: allow only users whose role is in `roles`."""

    async def checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have permission to do this.")
        return user

    return checker
