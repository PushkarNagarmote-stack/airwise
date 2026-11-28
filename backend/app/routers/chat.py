"""Grounded follow-up chat router."""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.rate_limit import require_rate_limit
from app.models.schemas import ChatRequest, ChatResponse
from app.routers.plan import get_gemini_advisor
from app.services.gemini import GeminiAdvisor

router = APIRouter(prefix="/api", tags=["chat"])


@router.post(
    "/chat",
    response_model=ChatResponse,
    dependencies=[Depends(require_rate_limit)],
    summary="Answer a follow-up question grounded in current readings and profile",
)
async def chat_follow_up(
    payload: ChatRequest,
    gemini_advisor: Annotated[GeminiAdvisor, Depends(get_gemini_advisor)],
) -> ChatResponse:
    """Answer user follow-up questions using only the supplied air reading and profile."""
    reply = await gemini_advisor.answer_chat(
        message=payload.message,
        air=payload.air,
        profile=payload.profile,
    )
    return ChatResponse(reply=reply)
