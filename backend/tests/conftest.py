"""Test setup: temporary SQLite database, temporary upload folder, and AI disabled unless a test enables it."""
import os
import tempfile

# Tests use a throwaway SQLite file by default. Set TEST_DATABASE_URL to run the whole suite
# against PostgreSQL (CI does this), which catches dialect-specific problems.
_db_file = tempfile.NamedTemporaryFile(suffix=".db", delete=False).name
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL", f"sqlite+aiosqlite:///{_db_file}")
os.environ["ENVIRONMENT"] = "test"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-that-is-long-enough-123456"

from pathlib import Path  # noqa: E402

import pytest  # noqa: E402
import pytest_asyncio  # noqa: E402
from httpx import ASGITransport, AsyncClient  # noqa: E402

from app.core.database import Base, engine  # noqa: E402
from app.core.rate_limit import limiter  # noqa: E402
from app.main import app  # noqa: E402
from app.services.ai import get_ai_provider  # noqa: E402
from app.services.ai.providers import NullProvider  # noqa: E402
from app.services.storage import LocalFileStorage, get_storage  # noqa: E402


@pytest_asyncio.fixture(autouse=True)
async def reset_database():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()


@pytest_asyncio.fixture
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as async_client:
        yield async_client


@pytest.fixture(autouse=True)
def reset_rate_limiter():
    """Rate limiting is off in most tests (every client shares one IP). Security tests turn it on."""
    limiter.reset()
    limiter.enabled = False
    yield
    limiter.reset()
    limiter.enabled = False


@pytest.fixture(autouse=True)
def isolated_dependencies(tmp_path: Path):
    """Each test gets its own upload folder, and AI is off unless a test enables a fake provider."""
    storage = LocalFileStorage(tmp_path / "uploads")
    app.dependency_overrides[get_storage] = lambda: storage
    app.dependency_overrides[get_ai_provider] = lambda: NullProvider()
    yield storage
    app.dependency_overrides.clear()
