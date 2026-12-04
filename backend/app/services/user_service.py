"""User persistence and authentication logic. Routers stay thin and call this module."""
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_password, verify_password
from app.models.user import User
from app.schemas.user import UserCreate, UserUpdate

# Verifying against a dummy hash keeps login timing similar whether or not the email exists.
_DUMMY_HASH = hash_password("timing-equalizer-password")


class DuplicateEmailError(Exception):
    """Raised when registering an email that already exists."""


def normalize_email(email: str) -> str:
    return email.strip().lower()


async def get_by_email(db: AsyncSession, email: str) -> User | None:
    result = await db.execute(select(User).where(User.email == normalize_email(email)))
    return result.scalar_one_or_none()


async def get_by_id(db: AsyncSession, user_id: int) -> User | None:
    return await db.get(User, user_id)


async def create_user(db: AsyncSession, data: UserCreate) -> User:
    user = User(
        name=data.name,
        email=normalize_email(data.email),
        password_hash=hash_password(data.password),
    )
    db.add(user)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise DuplicateEmailError from None
    await db.refresh(user)
    return user


async def authenticate(db: AsyncSession, email: str, password: str) -> User | None:
    user = await get_by_email(db, email)
    if user is None:
        verify_password(password, _DUMMY_HASH)
        return None
    return user if verify_password(password, user.password_hash) else None


async def update_profile(db: AsyncSession, user: User, data: UserUpdate) -> User:
    for field, value in data.model_dump(exclude_unset=True).items():
        if field == "name" and value is None:
            continue  # name is required; ignore explicit nulls
        setattr(user, field, value.strip() if isinstance(value, str) else value)
    await db.commit()
    await db.refresh(user)
    return user


async def revoke_all_sessions(db: AsyncSession, user: User) -> None:
    user.token_version += 1
    await db.commit()


async def change_password(db: AsyncSession, user: User, current_password: str, new_password: str) -> bool:
    """Returns False when the current password is wrong. A successful change signs out every session."""
    if not verify_password(current_password, user.password_hash):
        return False
    user.password_hash = hash_password(new_password)
    user.token_version += 1
    await db.commit()
    return True
