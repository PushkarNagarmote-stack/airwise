"""Integration tests for POST /api/chat endpoint."""

from datetime import UTC, datetime

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.models.schemas import AirReading, HouseholdProfile
from app.routers.plan import get_gemini_advisor
from app.services.gemini import GeminiUnavailableError


class StubChatAdvisor:
    """Stub Gemini advisor for chat endpoint tests."""

    def __init__(self, reply: str = "", *, fail: bool = False) -> None:
        self.reply = reply
        self.fail = fail
        self.last_message = ""

    async def answer_chat(
        self,
        *,
        message: str,
        air: AirReading,
        profile: HouseholdProfile,
    ) -> str:
        self.last_message = message
        if self.fail:
            raise GeminiUnavailableError("Couldn't answer right now. Try again.")
        return self.reply


def _chat_payload() -> dict[str, object]:
    return {
        "message": "Is it safe to jog today?",
        "profile": {
            "members": ["adult"],
            "sensitive": ["none"],
            "commute": "metro",
            "commute_km": 5,
            "home": {"ac": False, "purifier": False, "cooking": "lpg"},
            "language": "en",
        },
        "air": {
            "station": "Shivajinagar, Pune",
            "distance_km": 1.5,
            "source": "OpenAQ",
            "measured_at": datetime(2026, 11, 28, 9, 0, tzinfo=UTC).isoformat(),
            "is_stale": False,
            "pollutants": {"pm25": 110.0, "pm10": 170.0, "no2": 32.0},
            "aqi": 267,
            "category": "Poor",
            "dominant": "pm25",
        },
    }


def test_post_chat_returns_grounded_reply() -> None:
    app = create_app(Settings())
    stub = StubChatAdvisor(reply="With AQI 267 (Poor), skip outdoor jogging and stretch indoors.")
    app.dependency_overrides[get_gemini_advisor] = lambda: stub
    client = TestClient(app)

    response = client.post("/api/chat", json=_chat_payload())

    assert response.status_code == 200
    assert response.json()["reply"].startswith("With AQI 267")
    assert stub.last_message == "Is it safe to jog today?"


def test_post_chat_maps_gemini_failure_to_clean_502() -> None:
    app = create_app(Settings())
    app.dependency_overrides[get_gemini_advisor] = lambda: StubChatAdvisor(fail=True)
    client = TestClient(app)

    response = client.post("/api/chat", json=_chat_payload())

    assert response.status_code == 502
    assert response.json() == {
        "error": "upstream_error",
        "detail": "Couldn't answer right now. Try again.",
    }
