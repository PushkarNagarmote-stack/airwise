"""Unit tests for air quality API clients, fallback chain, caching, and stale detection."""

from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import pytest

from app.config import Settings
from app.core.errors import StationNotFoundError, UpstreamServiceError
from app.services.air_client import (
    AirQualityService,
    Coordinates,
    ProviderConfigError,
    fetch_from_cpcb,
    fetch_from_openaq,
    is_reading_stale,
)

FIXED_NOW = datetime(2026, 11, 28, 12, 0, tzinfo=UTC)


def _mock_client(handler: Any) -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


def test_is_reading_stale_threshold() -> None:
    fresh_ts = FIXED_NOW - timedelta(hours=2, minutes=59)
    boundary_ts = FIXED_NOW - timedelta(hours=3)
    stale_ts = FIXED_NOW - timedelta(hours=3, minutes=1)

    assert is_reading_stale(fresh_ts, now=FIXED_NOW) is False
    assert is_reading_stale(boundary_ts, now=FIXED_NOW) is False
    assert is_reading_stale(stale_ts, now=FIXED_NOW) is True


@pytest.mark.anyio
async def test_openaq_missing_key_fails_clearly() -> None:
    async with _mock_client(lambda req: httpx.Response(200, json={})) as client:
        with pytest.raises(ProviderConfigError, match="OPENAQ_API_KEY"):
            await fetch_from_openaq(
                client,
                coords=Coordinates(lat=28.61, lon=77.20, label="Delhi"),
                api_key="",
                now=FIXED_NOW,
            )


@pytest.mark.anyio
async def test_cpcb_missing_key_fails_clearly() -> None:
    async with _mock_client(lambda req: httpx.Response(200, json={})) as client:
        with pytest.raises(ProviderConfigError, match="DATA_GOV_IN_API_KEY"):
            await fetch_from_cpcb(
                client,
                city="Delhi",
                coords=Coordinates(lat=28.61, lon=77.20, label="Delhi"),
                api_key="   ",
                now=FIXED_NOW,
            )


@pytest.mark.anyio
async def test_openaq_picks_nearest_station_and_computes_aqi() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v3/locations":
            assert request.headers.get("X-API-Key") == "test-openaq-key"
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": 200,
                            "name": "Far Station",
                            "coordinates": {"latitude": 28.70, "longitude": 77.30},
                            "sensors": [{"id": 1, "parameter": {"name": "pm25"}}],
                        },
                        {
                            "id": 100,
                            "name": "Mandir Marg, Delhi",
                            "coordinates": {"latitude": 28.63, "longitude": 77.20},
                            "sensors": [
                                {"id": 11, "parameter": {"name": "pm25"}},
                                {"id": 12, "parameter": {"name": "pm10"}},
                            ],
                        },
                    ]
                },
            )
        if request.url.path == "/v3/locations/100/latest":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "sensorsId": 11,
                            "value": 105.0,
                            "datetime": {"utc": "2026-11-28T11:30:00Z"},
                        },
                        {
                            "sensorsId": 12,
                            "value": 180.0,
                            "datetime": {"utc": "2026-11-28T11:30:00Z"},
                        },
                    ]
                },
            )
        return httpx.Response(404)

    async with _mock_client(handler) as client:
        reading = await fetch_from_openaq(
            client,
            coords=Coordinates(lat=28.61, lon=77.20, label="Delhi"),
            api_key="test-openaq-key",
            now=FIXED_NOW,
        )

    assert reading.station == "Mandir Marg, Delhi"
    assert reading.source == "OpenAQ"
    assert reading.is_stale is False
    assert reading.pollutants.pm25 == 105.0
    assert reading.pollutants.pm10 == 180.0
    assert reading.dominant == "pm25"
    assert reading.category == "Poor"
    assert reading.distance_km < 5.0


@pytest.mark.anyio
async def test_openaq_no_station_raises_not_found() -> None:
    async with _mock_client(lambda req: httpx.Response(200, json={"results": []})) as client:
        with pytest.raises(StationNotFoundError):
            await fetch_from_openaq(
                client,
                coords=Coordinates(lat=28.61, lon=77.20, label="Delhi"),
                api_key="test-key",
                now=FIXED_NOW,
            )


@pytest.mark.anyio
async def test_cpcb_parses_ist_timestamp_and_marks_stale() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        # 12:00 UTC is 17:30 IST. Reading at 13:00 IST (07:30 UTC) is 4.5h old -> stale.
        return httpx.Response(
            200,
            json={
                "records": [
                    {
                        "station": "ITO, Delhi - CPCB",
                        "pollutant_id": "PM2.5",
                        "avg_value": "140",
                        "last_update": "28-11-2026 13:00:00",
                        "latitude": "28.6286",
                        "longitude": "77.2410",
                    },
                    {
                        "station": "ITO, Delhi - CPCB",
                        "pollutant_id": "NO2",
                        "avg_value": "55",
                        "last_update": "28-11-2026 13:00:00",
                        "latitude": "28.6286",
                        "longitude": "77.2410",
                    },
                ]
            },
        )

    async with _mock_client(handler) as client:
        reading = await fetch_from_cpcb(
            client,
            city="Delhi",
            coords=Coordinates(lat=28.61, lon=77.20, label="Delhi"),
            api_key="test-cpcb-key",
            now=FIXED_NOW,
        )

    assert reading.source == "CPCB"
    assert reading.station == "ITO, Delhi - CPCB"
    assert reading.is_stale is True
    assert reading.category == "Very Poor"
    assert reading.dominant == "pm25"


@pytest.mark.anyio
async def test_service_falls_back_to_labeled_open_meteo_and_uses_cache() -> None:
    call_counts = {"geocode": 0, "open_meteo": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        if "geocoding-api.open-meteo.com" in str(request.url):
            call_counts["geocode"] += 1
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "name": "Pune",
                            "latitude": 18.52,
                            "longitude": 73.85,
                            "country_code": "IN",
                        }
                    ]
                },
            )
        if "air-quality-api.open-meteo.com" in str(request.url):
            call_counts["open_meteo"] += 1
            return httpx.Response(
                200,
                json={
                    "current": {
                        "time": "2026-11-28T11:00",
                        "pm2_5": 45.0,
                        "pm10": 70.0,
                        "nitrogen_dioxide": 25.0,
                    }
                },
            )
        return httpx.Response(404)

    settings = Settings(openaq_api_key="", data_gov_in_api_key="", cache_ttl_seconds=600)
    async with _mock_client(handler) as client:
        service = AirQualityService(settings, client=client, clock=lambda: FIXED_NOW)

        first = await service.get_air_reading(city="Pune")
        second = await service.get_air_reading(city="Pune")

    assert first.source == "Open-Meteo (Modeled Fallback)"
    assert first.category == "Satisfactory"
    assert second == first
    assert call_counts == {"geocode": 1, "open_meteo": 1}


@pytest.mark.anyio
async def test_service_retries_once_and_serves_stale_cache_on_outage() -> None:
    attempts = {"air": 0}
    should_fail = {"value": False}

    def handler(request: httpx.Request) -> httpx.Response:
        if "air-quality-api.open-meteo.com" in str(request.url):
            attempts["air"] += 1
            if should_fail["value"] or attempts["air"] == 1:
                return httpx.Response(503)
            return httpx.Response(
                200,
                json={
                    "current": {
                        "time": "2026-11-28T11:45",
                        "pm2_5": 75.0,
                    }
                },
            )
        return httpx.Response(404)

    settings = Settings(openaq_api_key="", data_gov_in_api_key="", cache_ttl_seconds=600)
    async with _mock_client(handler) as client:
        service = AirQualityService(settings, client=client, clock=lambda: FIXED_NOW)

        # First call hits 503 once, retries once, and succeeds.
        initial = await service.get_air_reading(lat=19.07, lon=72.87)
        assert initial.is_stale is False
        assert attempts["air"] == 2

        # Expire fresh cache, force upstream failure -> returns stale cached reading.
        service._fresh_cache.clear()
        should_fail["value"] = True
        stale_fallback = await service.get_air_reading(lat=19.07, lon=72.87)
        assert stale_fallback.is_stale is True
        assert stale_fallback.aqi == initial.aqi


@pytest.mark.anyio
async def test_service_raises_station_not_found_without_modeled_fallback() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v3/locations":
            return httpx.Response(200, json={"results": []})
        return httpx.Response(404)

    settings = Settings(openaq_api_key="test-key", data_gov_in_api_key="")
    async with _mock_client(handler) as client:
        service = AirQualityService(settings, client=client, clock=lambda: FIXED_NOW)
        with pytest.raises(StationNotFoundError):
            await service.get_air_reading(
                lat=10.0,
                lon=76.0,
                use_modeled_fallback=False,
            )


@pytest.mark.anyio
async def test_service_raises_upstream_error_when_all_providers_fail() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(500)

    settings = Settings(openaq_api_key="", data_gov_in_api_key="")
    async with _mock_client(handler) as client:
        service = AirQualityService(settings, client=client, clock=lambda: FIXED_NOW)
        with pytest.raises(UpstreamServiceError):
            await service.get_air_reading(lat=19.07, lon=72.87)
