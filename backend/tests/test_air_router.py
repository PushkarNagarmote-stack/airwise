"""Tests for GET /api/air endpoint."""

from datetime import UTC, datetime

from fastapi.testclient import TestClient

from app.config import Settings
from app.core.errors import StationNotFoundError, UpstreamServiceError
from app.main import create_app
from app.models.schemas import AirReading, Pollutants
from app.routers.air import get_air_service


class FakeAirService:
    """Deterministic stub for testing /api/air routing and validation."""

    def __init__(
        self,
        reading: AirReading | None = None,
        error: Exception | None = None,
    ) -> None:
        self.reading = reading
        self.error = error
        self.calls: list[dict[str, object]] = []

    async def get_air_reading(
        self,
        *,
        city: str = "",
        locality: str = "",
        lat: float | None = None,
        lon: float | None = None,
        use_modeled_fallback: bool = True,
    ) -> AirReading:
        self.calls.append(
            {
                "city": city,
                "locality": locality,
                "lat": lat,
                "lon": lon,
                "use_modeled_fallback": use_modeled_fallback,
            }
        )
        if self.error is not None:
            raise self.error
        assert self.reading is not None
        return self.reading


def _sample_reading() -> AirReading:
    return AirReading(
        station="RK Puram, Delhi",
        distance_km=1.8,
        source="OpenAQ",
        measured_at=datetime(2026, 11, 28, 11, 0, tzinfo=UTC),
        is_stale=False,
        pollutants=Pollutants(pm25=112.0, pm10=195.0, no2=42.0),
        aqi=274,
        category="Poor",
        dominant="pm25",
    )


def test_get_air_returns_normalized_reading() -> None:
    app = create_app(Settings())
    fake = FakeAirService(reading=_sample_reading())
    app.dependency_overrides[get_air_service] = lambda: fake
    client = TestClient(app)

    response = client.get("/api/air", params={"city": "Delhi", "locality": "RK Puram"})

    assert response.status_code == 200
    body = response.json()
    assert body["station"] == "RK Puram, Delhi"
    assert body["aqi"] == 274
    assert body["category"] == "Poor"
    assert body["dominant"] == "pm25"
    assert fake.calls[0]["city"] == "Delhi"


def test_get_air_rejects_missing_or_partial_location() -> None:
    app = create_app(Settings())
    client = TestClient(app)

    empty_res = client.get("/api/air")
    assert empty_res.status_code == 400
    assert empty_res.json()["error"] == "invalid_location"

    partial_res = client.get("/api/air", params={"lat": 28.6})
    assert partial_res.status_code == 400
    assert partial_res.json()["error"] == "invalid_location"


def test_get_air_maps_no_station_and_upstream_errors() -> None:
    app = create_app(Settings())
    app.dependency_overrides[get_air_service] = lambda: FakeAirService(error=StationNotFoundError())
    client = TestClient(app)

    not_found = client.get("/api/air", params={"city": "Nowhereville"})
    assert not_found.status_code == 404
    assert not_found.json()["error"] == "no_station"

    app.dependency_overrides[get_air_service] = lambda: FakeAirService(error=UpstreamServiceError())
    upstream_err = client.get("/api/air", params={"lat": 28.6, "lon": 77.2})
    assert upstream_err.status_code == 502
    assert upstream_err.json()["error"] == "upstream_error"
