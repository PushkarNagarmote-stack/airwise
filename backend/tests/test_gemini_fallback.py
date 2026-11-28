"""Unit tests for GeminiAdvisor retry/validation and rule-based fallback plan."""

from datetime import UTC, datetime
from types import SimpleNamespace
from typing import Any

import pytest

from app.config import Settings
from app.models.schemas import (
    AirReading,
    DailyPlan,
    HomeSetup,
    HouseholdProfile,
    PlanItem,
    Pollutants,
)
from app.services.fallback import build_fallback_plan
from app.services.gemini import GeminiAdvisor, GeminiUnavailableError


def _sample_air() -> AirReading:
    return AirReading(
        station="Worli, Mumbai",
        distance_km=2.0,
        source="OpenAQ",
        measured_at=datetime(2026, 11, 28, 10, 0, tzinfo=UTC),
        is_stale=False,
        pollutants=Pollutants(pm25=95.0, pm10=140.0, no2=40.0),
        aqi=217,
        category="Poor",
        dominant="pm25",
    )


def _sample_profile() -> HouseholdProfile:
    return HouseholdProfile(
        members=["adult", "elder"],
        sensitive=["asthma"],
        commute="car",
        commute_km=10.0,
        home=HomeSetup(ac=False, purifier=True, cooking="lpg"),
        language="en",
    )


def _valid_plan_json() -> str:
    item = PlanItem(
        title="Indoor workout",
        action="Exercise indoors instead of jogging outside.",
        why="AQI is 217 (Poor) near Worli.",
        impact="Est. lowers fine particle inhalation",
        impact_basis="Reduced breathing rate indoors.",
    )
    plan = DailyPlan(
        summary="Air quality is Poor today; prioritize indoor protection.",
        routine=[item],
        indoor_air=[item],
        swaps=[item],
        caution="Keep asthma medication handy and consult a doctor if symptoms appear.",
    )
    return plan.model_dump_json()


@pytest.mark.anyio
async def test_gemini_missing_key_raises_unavailable() -> None:
    advisor = GeminiAdvisor(Settings(gemini_api_key=""))
    with pytest.raises(GeminiUnavailableError, match="GEMINI_API_KEY"):
        await advisor.generate_plan(air=_sample_air(), profile=_sample_profile())


@pytest.mark.anyio
async def test_gemini_retries_once_on_invalid_json_then_succeeds() -> None:
    responses = iter(["not valid json", _valid_plan_json()])

    class FakeModels:
        async def generate_content(self, **_kwargs: Any) -> Any:
            return SimpleNamespace(text=next(responses))

    advisor = GeminiAdvisor(Settings(gemini_api_key="test-key"))
    advisor._client = SimpleNamespace(aio=SimpleNamespace(models=FakeModels()))  # type: ignore[assignment]

    plan = await advisor.generate_plan(air=_sample_air(), profile=_sample_profile())
    assert plan.summary.startswith("Air quality is Poor")
    assert len(plan.routine) == 1


@pytest.mark.anyio
async def test_gemini_exhausts_retry_and_raises_unavailable() -> None:
    class FakeModels:
        async def generate_content(self, **_kwargs: Any) -> Any:
            return SimpleNamespace(text="{invalid")

    advisor = GeminiAdvisor(Settings(gemini_api_key="test-key"))
    advisor._client = SimpleNamespace(aio=SimpleNamespace(models=FakeModels()))  # type: ignore[assignment]

    with pytest.raises(GeminiUnavailableError):
        await advisor.generate_plan(air=_sample_air(), profile=_sample_profile())


def test_fallback_plan_adapts_to_profile_and_language() -> None:
    plan_en = build_fallback_plan(_sample_air(), _sample_profile())
    assert "217" in plan_en.summary
    assert any("purifier" in item.title.lower() for item in plan_en.indoor_air)
    assert "doctor" in plan_en.caution.lower()

    profile_hi = _sample_profile().model_copy(update={"language": "hi"})
    plan_hi = build_fallback_plan(_sample_air(), profile_hi)
    assert "AQI 217" in plan_hi.summary
