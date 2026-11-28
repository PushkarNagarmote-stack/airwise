"""Health check router."""

import logging

from fastapi import APIRouter, Request

from app.models.schemas import HealthResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=HealthResponse, summary="Health check")
async def health_check(request: Request) -> HealthResponse:
    """Return service health status and version for liveness probes."""
    logger.debug("Health check requested from %s", request.client)
    return HealthResponse(status="ok")
