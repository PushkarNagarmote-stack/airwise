"""Structured application exceptions and FastAPI exception handlers."""

import logging

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.models.schemas import ErrorResponse

logger = logging.getLogger(__name__)


class AirWiseError(Exception):
    """Base application exception mapped to a clean JSON HTTP response."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int = 500,
        error_code: str = "internal_error",
        headers: dict[str, str] | None = None,
    ) -> None:
        """Initialise with message, HTTP status, error code, and optional response headers."""
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code
        self.headers = headers


class RateLimitError(AirWiseError):
    """Raised when a client exceeds the allowed request rate."""

    def __init__(self, retry_after_seconds: int = 60) -> None:
        """Initialise with retry delay in seconds (minimum 1)."""
        super().__init__(
            "Too many requests, try again in a minute.",
            status_code=429,
            error_code="rate_limited",
            headers={"Retry-After": str(max(1, retry_after_seconds))},
        )


class StationNotFoundError(AirWiseError):
    """Raised when no monitoring station is found near the requested location."""

    def __init__(
        self,
        message: str = "No monitoring station near this location. Try a nearby city.",
    ) -> None:
        """Initialise with an optional custom message."""
        super().__init__(message, status_code=404, error_code="no_station")


class UpstreamServiceError(AirWiseError):
    """Raised when an external air quality or AI dependency fails."""

    def __init__(
        self,
        message: str = "Unable to reach external service right now. Please try again.",
    ) -> None:
        """Initialise with an optional custom message."""
        super().__init__(message, status_code=502, error_code="upstream_error")


def register_exception_handlers(app: FastAPI) -> None:
    """Register global exception handlers on the FastAPI application."""

    @app.exception_handler(AirWiseError)
    async def handle_airwise_error(_request: Request, exc: AirWiseError) -> JSONResponse:
        payload = ErrorResponse(error=exc.error_code, detail=exc.message)
        return JSONResponse(
            status_code=exc.status_code,
            content=payload.model_dump(),
            headers=exc.headers,
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(_request: Request, exc: Exception) -> JSONResponse:
        # Log the exception server-side without exposing internal details to clients.
        logger.exception("Unhandled server error: %s", type(exc).__name__)
        payload = ErrorResponse(
            error="internal_error",
            detail="Something went wrong on our side. Please try again.",
        )
        return JSONResponse(status_code=500, content=payload.model_dump())
