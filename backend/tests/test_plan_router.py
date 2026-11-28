"""Integration tests for POST /api/plan endpoint."""

from datetime import UTC, datetime

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.models.schemas import AirReading, DailyPlan, HouseholdProfile, PlanItem, Pollutants
from app.routers.air import get_air_service
from app.routers.plan import get_gemini_advisor
from app.services.gemini import GeminiUnavailableError


class StubAirService:
    """Stub air service returning deterministic readings."""

    def __init__(self, reading: AirReading) -> None:
        self.reading = reading

    async def get_air_reading(
        self,
        *,
        city: str = "",
        locality: str = "",
        lat: float | None = None,
        lon: float | None = None,
        use_modeled_fallback: bool = True,
    ) -> AirReading:
        return self.reading


class StubGeminiAdvisor:
    """Stub Gemini advisor returning either a valid DailyPlan or raising."""

    def __init__(self, plan: DailyPlan | None = None, *, fail: bool = False) -> None:
        self.plan = plan
        self.fail = fail

    async def generate_plan(
        self,
        *,
        air: AirReading,
        profile: HouseholdProfile,
    ) -> DailyPlan:
        if self.fail:
            raise GeminiUnavailableError("Simulated LLM failure")
        assert self.plan is not None
        return self.plan


def _sample_air() -> AirReading:
    return AirReading(
        station="Bandra, Mumbai",
        distance_km=1.4,
        source="OpenAQ",
        measured_at=datetime(2026, 11, 28, 10, 30, tzinfo=UTC),
        is_stale=False,
        pollutants=Pollutants(pm25=98.0, pm10=160.0, no2=35.0),
        aqi=227,
        category="Poor",
        dominant="pm25",
    )


def _sample_plan() -> DailyPlan:
    item = PlanItem(
        title="Mask outdoors",
        action="Wear an N95 mask on your commute.",
        why="PM2.5 is elevated at 98 µg/m³.",
        impact="Est. reduces particle inhalation",
        impact_basis="N95 filtration rating.",
    )
    return DailyPlan(
        summary="Air quality is Poor today; keep strenuous activity indoors.",
        routine=[item],
        indoor_air=[item],
        swaps=[item],
        caution="Consult a doctor if anyone feels breathless.",
    )


def _request_body() -> dict[str, object]:
    return {
        "location": {"city": "Mumbai", "locality": "Bandra"},
        "profile": {
            "members": ["adult", "child"],
            "sensitive": ["asthma"],
            "commute": "two_wheeler",
            "commute_km": 8,
            "home": {"ac": True, "purifier": False, "cooking": "lpg"},
            "language": "en",
        },
    }


def test_post_plan_returns_gemini_plan_when_valid() -> None:
    app = create_app(Settings())
    app.dependency_overrides[get_air_service] = lambda: StubAirService(_sample_air())
    app.dependency_overrides[get_gemini_advisor] = lambda: StubGeminiAdvisor(_sample_plan())
    client = TestClient(app)

    response = client.post("/api/plan", json=_request_body())

    assert response.status_code == 200
    data = response.json()
    assert data["generated_by"] == "gemini"
    assert data["air"]["station"] == "Bandra, Mumbai"
    assert data["plan"]["summary"].startswith("Air quality is Poor")


def test_post_plan_falls_back_when_gemini_fails() -> None:
    app = create_app(Settings())
    app.dependency_overrides[get_air_service] = lambda: StubAirService(_sample_air())
    app.dependency_overrides[get_gemini_advisor] = lambda: StubGeminiAdvisor(fail=True)
    client = TestClient(app)

    response = client.post("/api/plan", json=_request_body())

    assert response.status_code == 200
    data = response.json()
    assert data["generated_by"] == "fallback"
    assert data["air"]["aqi"] == 227
    assert len(data["plan"]["routine"]) >= 1
    assert len(data["plan"]["indoor_air"]) >= 1
    assert len(data["plan"]["swaps"]) >= 1


def test_post_plan_validates_profile_and_location() -> None:
    app = create_app(Settings())
    client = TestClient(app)

    bad_payload = {
        "location": {"city": ""},
        "profile": {"members": [], "commute": "car", "commute_km": 300},
    }
    response = client.post("/api/plan", json=bad_payload)
    assert response.status_code == 422
