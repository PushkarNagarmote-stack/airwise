"""Personalized daily plan generation router."""

import logging
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Request

from app.core.rate_limit import require_rate_limit
from app.models.schemas import PlanRequest, PlanResponse
from app.routers.air import get_air_service
from app.services.air_client import AirQualityService
from app.services.fallback import build_fallback_plan
from app.services.gemini import GeminiAdvisor, GeminiUnavailableError

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["plan"])


def get_gemini_advisor(request: Request) -> GeminiAdvisor:
    """Resolve the shared GeminiAdvisor instance from application state."""
    advisor: GeminiAdvisor = request.app.state.gemini_advisor
    return advisor


@router.post(
    "/plan",
    response_model=PlanResponse,
    dependencies=[Depends(require_rate_limit)],
    summary="Generate personalized air quality action plan",
)
async def create_plan(
    payload: PlanRequest,
    air_service: Annotated[AirQualityService, Depends(get_air_service)],
    gemini_advisor: Annotated[GeminiAdvisor, Depends(get_gemini_advisor)],
) -> PlanResponse:
    """Fetch live air readings and generate an AI or rule-based DailyPlan."""
    air = await air_service.get_air_reading(
        city=payload.location.city,
        locality=payload.location.locality,
        lat=payload.location.lat,
        lon=payload.location.lon,
    )

    generated_by: Literal["gemini", "fallback"] = "gemini"
    try:
        plan = await gemini_advisor.generate_plan(air=air, profile=payload.profile)
    except GeminiUnavailableError as exc:
        logger.info("Using rule-based fallback plan: %s", exc)
        plan = build_fallback_plan(air=air, profile=payload.profile)
        generated_by = "fallback"

    return PlanResponse(air=air, plan=plan, generated_by=generated_by)
