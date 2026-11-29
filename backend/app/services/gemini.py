"""Gemini API wrapper for structured DailyPlan generation and grounded chat."""

import logging
from collections.abc import Callable
from typing import Final, TypeVar

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import ValidationError

from app.config import Settings
from app.core.errors import UpstreamServiceError
from app.models.schemas import AirReading, DailyPlan, HouseholdProfile
from app.services.impact import build_impact_context
from app.services.prompts import (
    CHAT_SYSTEM_PROMPT,
    PLAN_SYSTEM_PROMPT,
    build_chat_prompt,
    build_plan_prompt,
)

logger = logging.getLogger(__name__)

#: Maximum number of additional attempts after the first Gemini call fails.
MAX_GEMINI_RETRIES: Final[int] = 1
T = TypeVar("T")


class GeminiUnavailableError(UpstreamServiceError):
    """Raised when Gemini cannot produce a valid response after retry."""


class GeminiAdvisor:
    """Thin, typed wrapper around the `google-genai` async client."""

    def __init__(self, settings: Settings) -> None:
        """Initialise the advisor; creates a Gemini client only if an API key is configured."""
        self._settings = settings
        self._api_key = settings.gemini_api_key.strip()
        self._model = settings.gemini_model
        self._client: genai.Client | None = (
            genai.Client(api_key=self._api_key) if self._api_key else None
        )

    async def _generate_with_retry(
        self,
        *,
        operation: str,
        prompt: str,
        config: types.GenerateContentConfig,
        parser: Callable[[str], T],
        error_message: str,
    ) -> T:
        if self._client is None:
            logger.warning("GEMINI_API_KEY is not configured; cannot run Gemini %s.", operation)
            raise GeminiUnavailableError(f"GEMINI_API_KEY is not configured. {error_message}")

        last_error: Exception | None = None
        for attempt in range(MAX_GEMINI_RETRIES + 1):
            try:
                response = await self._client.aio.models.generate_content(
                    model=self._model,
                    contents=prompt,
                    config=config,
                )
                raw_text = (response.text or "").strip()
                if not raw_text:
                    raise ValueError(f"Gemini returned an empty {operation} response.")
                return parser(raw_text)
            except (ValidationError, ValueError, genai_errors.APIError) as exc:
                last_error = exc
                logger.warning(
                    "Gemini %s attempt %d failed (%s): %s",
                    operation,
                    attempt + 1,
                    type(exc).__name__,
                    exc,
                )
            except Exception as exc:
                last_error = exc
                logger.warning(
                    "Unexpected Gemini %s error on attempt %d: %s",
                    operation,
                    attempt + 1,
                    type(exc).__name__,
                )

        raise GeminiUnavailableError(error_message) from last_error

    async def generate_plan(
        self,
        *,
        air: AirReading,
        profile: HouseholdProfile,
    ) -> DailyPlan:
        """Generate and validate a DailyPlan from live readings and household profile."""
        impact_context = build_impact_context(profile)
        prompt = build_plan_prompt(air=air, profile=profile, impact_context=impact_context)
        config = types.GenerateContentConfig(
            system_instruction=PLAN_SYSTEM_PROMPT,
            response_mime_type="application/json",
            response_schema=DailyPlan,
            temperature=0.3,
        )
        return await self._generate_with_retry(
            operation="plan",
            prompt=prompt,
            config=config,
            parser=DailyPlan.model_validate_json,
            error_message="Unable to generate AI plan right now.",
        )

    async def answer_chat(
        self,
        *,
        message: str,
        air: AirReading,
        profile: HouseholdProfile,
    ) -> str:
        """Answer a follow-up question grounded in the supplied air reading and profile."""
        prompt = build_chat_prompt(message=message, air=air, profile=profile)
        config = types.GenerateContentConfig(
            system_instruction=CHAT_SYSTEM_PROMPT,
            temperature=0.4,
            max_output_tokens=500,
        )
        return await self._generate_with_retry(
            operation="chat",
            prompt=prompt,
            config=config,
            parser=lambda text: text,
            error_message="Couldn't answer right now. Try again.",
        )
