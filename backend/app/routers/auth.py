"""Authentication endpoints: register, login, refresh, logout.

The access token is returned in the JSON body and kept in memory by the frontend.
The refresh token is stored in an httpOnly cookie that only the /api/auth path can read.
"""
import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import get_current_user, unauthorized
from app.core.rate_limit import limit_by_ip
from app.core.security import create_token, decode_token
from app.models.user import User
from app.schemas.user import LoginRequest, TokenResponse, UserCreate, UserRead
from app.services import user_service
from app.services.user_service import DuplicateEmailError

router = APIRouter()

REFRESH_COOKIE_NAME = "refresh_token"
REFRESH_COOKIE_PATH = "/api/auth"


def _issue_tokens(user: User, response: Response) -> TokenResponse:
    settings = get_settings()
    refresh_token = create_token(user.id, "refresh", user.token_version)
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path=REFRESH_COOKIE_PATH,
        max_age=settings.refresh_token_expire_days * 24 * 60 * 60,
    )
    return TokenResponse(
        access_token=create_token(user.id, "access", user.token_version),
        user=UserRead.model_validate(user),
    )


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limit_by_ip("auth", "rate_limit_auth_per_minute"))],
)
async def register(payload: UserCreate, response: Response, db: AsyncSession = Depends(get_db)) -> TokenResponse:
    try:
        user = await user_service.create_user(db, payload)
    except DuplicateEmailError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.") from None
    return _issue_tokens(user, response)


@router.post("/login", response_model=TokenResponse, dependencies=[Depends(limit_by_ip("login", "rate_limit_auth_per_minute"))])
async def login(payload: LoginRequest, response: Response, db: AsyncSession = Depends(get_db)) -> TokenResponse:
    user = await user_service.authenticate(db, payload.email, payload.password)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Email or password is incorrect.")
    return _issue_tokens(user, response)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(request: Request, response: Response, db: AsyncSession = Depends(get_db)) -> TokenResponse:
    raw_token = request.cookies.get(REFRESH_COOKIE_NAME)
    if not raw_token:
        raise unauthorized()
    try:
        payload = decode_token(raw_token, "refresh")
    except jwt.PyJWTError:
        raise unauthorized() from None

    user = await user_service.get_by_id(db, int(payload["sub"]))
    if user is None or user.token_version != payload.get("tv"):
        raise unauthorized()
    return _issue_tokens(user, response)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def logout(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Response:
    # Bumping token_version signs out every device for this user, not just the current one.
    await user_service.revoke_all_sessions(db, user)
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    response.delete_cookie(REFRESH_COOKIE_NAME, path=REFRESH_COOKIE_PATH)
    return response
