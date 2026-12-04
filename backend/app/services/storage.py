"""Local file storage for uploaded resumes.

Files are saved under random names inside per-user folders, and the original file name is never
used on disk. Keys are resolved and checked so a key cannot escape the upload directory.
"""
from pathlib import Path
from uuid import uuid4

from app.core.config import get_settings


class LocalFileStorage:
    def __init__(self, base_dir: Path):
        self._base = base_dir.resolve()
        self._base.mkdir(parents=True, exist_ok=True)

    def _resolve(self, key: str) -> Path:
        candidate = (self._base / key).resolve()
        if self._base not in candidate.parents:
            raise ValueError("Invalid storage key.")
        return candidate

    def save(self, user_id: int, extension: str, data: bytes) -> str:
        if extension not in (".pdf", ".docx"):
            raise ValueError("Unsupported extension.")
        key = f"{user_id}/{uuid4().hex}{extension}"
        path = self._resolve(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return key

    def delete(self, key: str) -> None:
        self._resolve(key).unlink(missing_ok=True)


def get_storage() -> LocalFileStorage:
    """FastAPI dependency. Tests override this to use a temporary directory."""
    return LocalFileStorage(Path(get_settings().upload_dir))
