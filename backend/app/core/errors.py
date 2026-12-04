"""Domain errors raised by services. main.py maps them to HTTP responses."""


class AppError(Exception):
    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class NotFoundError(AppError):
    """The resource does not exist or belongs to another user (we never reveal which)."""


class ConflictError(AppError):
    """The request conflicts with current data, for example deleting a job that still has applications."""
