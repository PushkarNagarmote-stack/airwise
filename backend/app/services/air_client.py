"""Air quality API clients, normalization, caching, and fallback orchestration."""

import logging
import math
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta, timezone
from typing import Any, Final

import httpx

from app.config import Settings
from app.core.cache import TTLStore
from app.core.errors import StationNotFoundError, UpstreamServiceError
from app.models.schemas import AirReading, PollutantName, Pollutants
from app.services.aqi import calculate_aqi

logger = logging.getLogger(__name__)

STALE_THRESHOLD: Final[timedelta] = timedelta(hours=3)
OPENAQ_BASE_URL: Final[str] = "https://api.openaq.org/v3"
CPCB_RESOURCE_URL: Final[str] = (
    "https://api.data.gov.in/resource/3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69"
)
OPEN_METEO_GEOCODE_URL: Final[str] = "https://geocoding-api.open-meteo.com/v1/search"
OPEN_METEO_AIR_URL: Final[str] = "https://air-quality-api.open-meteo.com/v1/air-quality"

OPENAQ_SEARCH_RADIUS_METERS: Final[int] = 25_000
MAX_HTTP_RETRIES: Final[int] = 1
HTTP_SERVER_ERROR_MIN: Final[int] = 500


class ProviderConfigError(UpstreamServiceError):
    """Raised when an air quality provider requires an unconfigured API key."""

    # Inherits UpstreamServiceError.__init__ directly; no override needed.


@dataclass(frozen=True)
class Coordinates:
    """Resolved geographic coordinates and display label."""

    lat: float
    lon: float
    label: str


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Return great-circle distance in kilometers between two WGS84 points."""
    earth_radius_km = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = math.sin(d_phi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2) ** 2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(earth_radius_km * c, 2)


def is_reading_stale(
    measured_at: datetime,
    *,
    now: datetime | None = None,
) -> bool:
    """Return True if a reading is older than the 3-hour freshness threshold."""
    current = now or datetime.now(UTC)
    aware_measured = measured_at if measured_at.tzinfo else measured_at.replace(tzinfo=UTC)
    aware_now = current if current.tzinfo else current.replace(tzinfo=UTC)
    return (aware_now - aware_measured) > STALE_THRESHOLD


def parse_iso_datetime(raw: str | None) -> datetime | None:
    """Parse an ISO-8601 timestamp (including trailing Z) into a UTC-aware datetime."""
    if not raw or not raw.strip():
        return None
    normalized = raw.strip().replace("Z", "+00:00")
    try:
        parsed = datetime.fromisoformat(normalized)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=UTC)
    return parsed.astimezone(UTC)


async def _get_json_with_retry(
    client: httpx.AsyncClient,
    url: str,
    *,
    params: dict[str, Any] | None = None,
    headers: dict[str, str] | None = None,
    provider_name: str,
) -> dict[str, Any]:
    """Perform a GET request with at most 1 retry on transient network/5xx errors."""
    last_error: Exception | None = None
    for attempt in range(MAX_HTTP_RETRIES + 1):
        try:
            response = await client.get(url, params=params, headers=headers)
            if response.status_code >= HTTP_SERVER_ERROR_MIN and attempt < MAX_HTTP_RETRIES:
                continue
            response.raise_for_status()
            payload: dict[str, Any] = response.json()
            return payload
        except (httpx.TimeoutException, httpx.TransportError) as exc:
            last_error = exc
            if attempt < MAX_HTTP_RETRIES:
                continue
        except httpx.HTTPStatusError as exc:
            raise UpstreamServiceError(
                f"{provider_name} returned HTTP {exc.response.status_code}."
            ) from exc
        except ValueError as exc:
            raise UpstreamServiceError(f"{provider_name} returned invalid JSON.") from exc

    raise UpstreamServiceError(
        f"Timed out or failed connecting to {provider_name}."
    ) from last_error


async def geocode_location(
    client: httpx.AsyncClient,
    *,
    city: str,
    locality: str = "",
) -> Coordinates:
    """Resolve a city/locality string to coordinates via Open-Meteo Geocoding."""
    query = f"{locality}, {city}".strip(", ") if locality.strip() else city.strip()
    if not query:
        raise StationNotFoundError("Please provide a city or coordinates.")

    data = await _get_json_with_retry(
        client,
        OPEN_METEO_GEOCODE_URL,
        params={"name": query, "count": 5, "language": "en", "format": "json"},
        provider_name="Geocoding",
    )
    results = data.get("results") or []

    # Retry with city alone when an exact locality+city query yields no hits.
    if not results and locality.strip() and city.strip():
        data = await _get_json_with_retry(
            client,
            OPEN_METEO_GEOCODE_URL,
            params={"name": city.strip(), "count": 5, "language": "en", "format": "json"},
            provider_name="Geocoding",
        )
        results = data.get("results") or []

    if not results:
        raise StationNotFoundError(f"No monitoring station near '{query}'. Try a nearby city.")

    # Prefer Indian locations when multiple cities share a name.
    chosen = next(
        (item for item in results if item.get("country_code") == "IN"),
        results[0],
    )
    return Coordinates(
        lat=float(chosen["latitude"]),
        lon=float(chosen["longitude"]),
        label=str(chosen.get("name") or city.strip()),
    )


def _normalize_pollutant_key(raw_name: str) -> PollutantName | None:
    """Normalize provider pollutant identifiers (e.g. 'pm2.5', 'PM_25') to PollutantName."""
    key = raw_name.strip().lower().replace(".", "").replace("_", "")
    mapping: dict[str, PollutantName] = {
        "pm25": "pm25",
        "pm10": "pm10",
        "no2": "no2",
    }
    return mapping.get(key)


def _build_air_reading(
    *,
    station: str,
    distance_km: float,
    source: str,
    measured_at: datetime,
    pollutants: Pollutants,
    now: datetime | None = None,
) -> AirReading:
    """Compute IND-AQI and construct a normalized AirReading response model."""
    aqi, category, dominant = calculate_aqi(pollutants)
    return AirReading(
        station=station,
        distance_km=round(max(0.0, distance_km), 2),
        source=source,
        measured_at=measured_at,
        is_stale=is_reading_stale(measured_at, now=now),
        pollutants=pollutants,
        aqi=aqi,
        category=category,
        dominant=dominant,
    )


def _extract_openaq_candidates(
    locations: list[dict[str, Any]],
    coords: Coordinates,
) -> list[tuple[float, dict[str, Any]]]:
    """Rank OpenAQ locations by great-circle distance from target coordinates."""
    candidates: list[tuple[float, dict[str, Any]]] = []
    for loc in locations:
        loc_coords = loc.get("coordinates") or {}
        if "latitude" not in loc_coords or "longitude" not in loc_coords:
            continue
        dist = haversine_km(
            coords.lat,
            coords.lon,
            float(loc_coords["latitude"]),
            float(loc_coords["longitude"]),
        )
        candidates.append((dist, loc))
    candidates.sort(key=lambda pair: pair[0])
    return candidates


def _extract_openaq_sensor_map(location: dict[str, Any]) -> dict[int, PollutantName]:
    """Map OpenAQ sensor IDs to normalized AirWise pollutant keys."""
    sensor_map: dict[int, PollutantName] = {}
    for sensor in location.get("sensors") or []:
        param = (sensor.get("parameter") or {}).get("name", "")
        normalized = _normalize_pollutant_key(str(param))
        if normalized is not None and "id" in sensor:
            sensor_map[int(sensor["id"])] = normalized
    return sensor_map


def _parse_openaq_measurements(
    measurements: list[dict[str, Any]],
    sensor_map: dict[int, PollutantName],
) -> tuple[dict[PollutantName, float], list[datetime]]:
    """Extract non-negative pollutant values and UTC timestamps from OpenAQ latest results."""
    values: dict[PollutantName, float] = {}
    timestamps: list[datetime] = []
    for item in measurements:
        sensor_id = item.get("sensorsId")
        raw_val = item.get("value")
        if sensor_id is None or raw_val is None:
            continue
        pollutant = sensor_map.get(int(sensor_id))
        numeric_val = float(raw_val)
        if pollutant is None or numeric_val < 0:
            continue
        values[pollutant] = numeric_val
        ts = parse_iso_datetime((item.get("datetime") or {}).get("utc"))
        if ts is not None:
            timestamps.append(ts)
    return values, timestamps


async def fetch_from_openaq(
    client: httpx.AsyncClient,
    *,
    coords: Coordinates,
    api_key: str,
    now: datetime | None = None,
) -> AirReading:
    """Fetch nearest station measurements from OpenAQ v3."""
    if not api_key.strip():
        raise ProviderConfigError("OPENAQ_API_KEY is not configured; cannot query OpenAQ v3.")

    headers = {"X-API-Key": api_key.strip()}
    locations_data = await _get_json_with_retry(
        client,
        f"{OPENAQ_BASE_URL}/locations",
        params={
            "coordinates": f"{coords.lat:.4f},{coords.lon:.4f}",
            "radius": OPENAQ_SEARCH_RADIUS_METERS,
            "limit": 10,
        },
        headers=headers,
        provider_name="OpenAQ",
    )

    candidates = _extract_openaq_candidates(locations_data.get("results") or [], coords)
    if not candidates:
        raise StationNotFoundError

    for distance_km, location in candidates[:3]:
        sensor_map = _extract_openaq_sensor_map(location)
        if not sensor_map or "id" not in location:
            continue

        latest_data = await _get_json_with_retry(
            client,
            f"{OPENAQ_BASE_URL}/locations/{location['id']}/latest",
            headers=headers,
            provider_name="OpenAQ",
        )
        values, timestamps = _parse_openaq_measurements(
            latest_data.get("results") or [],
            sensor_map,
        )
        if not values:
            continue

        measured_at = max(timestamps) if timestamps else (now or datetime.now(UTC))
        station_name = str(location.get("name") or f"OpenAQ Station {location['id']}")
        return _build_air_reading(
            station=station_name,
            distance_km=distance_km,
            source="OpenAQ",
            measured_at=measured_at,
            pollutants=Pollutants(**values),
            now=now,
        )

    raise StationNotFoundError


def _parse_cpcb_timestamp(raw: str | None) -> datetime | None:
    """Parse CPCB IST timestamp formats into a UTC-aware datetime."""
    if not raw or not raw.strip():
        return None
    cleaned = raw.strip()
    for fmt in ("%d-%m-%Y %H:%M:%S", "%Y-%m-%d %H:%M:%S", "%d-%m-%Y %H:%M"):
        try:
            # CPCB timestamps are reported in IST (+05:30).
            ist = timezone(timedelta(hours=5, minutes=30))
            dt = datetime.strptime(cleaned, fmt).replace(tzinfo=ist)
            return dt.astimezone(UTC)
        except ValueError:
            continue
    return parse_iso_datetime(cleaned)


def _group_cpcb_records(records: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """Group CPCB pollutant rows by station name, discarding invalid or negative values."""
    grouped: dict[str, dict[str, Any]] = {}
    for row in records:
        station = str(row.get("station") or "").strip()
        pollutant_id = _normalize_pollutant_key(str(row.get("pollutant_id") or ""))
        if not station or pollutant_id is None:
            continue

        try:
            value = float(row.get("avg_value"))  # type: ignore[arg-type]
        except (TypeError, ValueError):
            continue
        if value < 0:
            continue

        entry = grouped.setdefault(
            station,
            {
                "pollutants": {},
                "timestamps": [],
                "lat": row.get("latitude"),
                "lon": row.get("longitude"),
            },
        )
        entry["pollutants"][pollutant_id] = value
        parsed_ts = _parse_cpcb_timestamp(row.get("last_update"))
        if parsed_ts is not None:
            entry["timestamps"].append(parsed_ts)
    return grouped


def _select_nearest_cpcb_station(
    grouped: dict[str, dict[str, Any]],
    coords: Coordinates,
) -> tuple[str, float, dict[str, Any]]:
    """Pick the CPCB station closest to the requested coordinates."""
    best_station = ""
    best_distance = float("inf")
    best_entry: dict[str, Any] | None = None
    for station_name, entry in grouped.items():
        try:
            dist = haversine_km(coords.lat, coords.lon, float(entry["lat"]), float(entry["lon"]))
        except (TypeError, ValueError):
            dist = 0.0
        if dist < best_distance:
            best_distance = dist
            best_station = station_name
            best_entry = entry

    if best_entry is None or not best_entry["pollutants"]:
        raise StationNotFoundError
    return best_station, best_distance, best_entry


async def fetch_from_cpcb(
    client: httpx.AsyncClient,
    *,
    city: str,
    coords: Coordinates,
    api_key: str,
    now: datetime | None = None,
) -> AirReading:
    """Fetch latest station measurements from data.gov.in CPCB dataset."""
    if not api_key.strip():
        raise ProviderConfigError("DATA_GOV_IN_API_KEY is not configured; cannot query CPCB API.")

    target_city = city.strip() or coords.label
    data = await _get_json_with_retry(
        client,
        CPCB_RESOURCE_URL,
        params={
            "api-key": api_key.strip(),
            "format": "json",
            "limit": 50,
            "filters[city]": target_city,
        },
        provider_name="CPCB (data.gov.in)",
    )

    records = data.get("records") or []
    grouped = _group_cpcb_records(records)
    if not grouped:
        raise StationNotFoundError

    best_station, best_distance, best_entry = _select_nearest_cpcb_station(grouped, coords)
    measured_at = (
        max(best_entry["timestamps"]) if best_entry["timestamps"] else (now or datetime.now(UTC))
    )
    return _build_air_reading(
        station=best_station,
        distance_km=best_distance,
        source="CPCB",
        measured_at=measured_at,
        pollutants=Pollutants(**best_entry["pollutants"]),
        now=now,
    )


async def fetch_from_open_meteo(
    client: httpx.AsyncClient,
    *,
    coords: Coordinates,
    now: datetime | None = None,
) -> AirReading:
    """Fetch modeled air quality fallback data from Open-Meteo (no API key required)."""
    data = await _get_json_with_retry(
        client,
        OPEN_METEO_AIR_URL,
        params={
            "latitude": f"{coords.lat:.4f}",
            "longitude": f"{coords.lon:.4f}",
            "current": "pm2_5,pm10,nitrogen_dioxide",
            "timezone": "UTC",
        },
        provider_name="Open-Meteo",
    )

    current = data.get("current") or {}
    values: dict[PollutantName, float] = {}
    field_map: tuple[tuple[str, PollutantName], ...] = (
        ("pm2_5", "pm25"),
        ("pm10", "pm10"),
        ("nitrogen_dioxide", "no2"),
    )
    for api_field, pollutant in field_map:
        raw_val = current.get(api_field)
        if raw_val is not None:
            numeric_val = float(raw_val)
            if numeric_val >= 0:
                values[pollutant] = numeric_val

    if not values:
        raise UpstreamServiceError("Open-Meteo returned no pollutant values.")

    measured_at = parse_iso_datetime(current.get("time")) or (now or datetime.now(UTC))
    return _build_air_reading(
        station=f"Open-Meteo Grid ({coords.label})",
        distance_km=0.0,
        source="Open-Meteo (Modeled Fallback)",
        measured_at=measured_at,
        pollutants=Pollutants(**values),
        now=now,
    )


class AirQualityService:
    """Orchestrates geocoding, caching, primary station lookup, and fallbacks."""

    def __init__(
        self,
        settings: Settings,
        *,
        client: httpx.AsyncClient | None = None,
        clock: Callable[[], datetime] | None = None,
    ) -> None:
        self._settings = settings
        self._external_client = client
        self._clock = clock or (lambda: datetime.now(UTC))
        self._fresh_cache: TTLStore[AirReading] = TTLStore(
            maxsize=256,
            ttl_seconds=settings.cache_ttl_seconds,
        )
        # Retain last known readings up to 24h so API outages can serve a labeled stale fallback.
        self._stale_cache: TTLStore[AirReading] = TTLStore(
            maxsize=256,
            ttl_seconds=86_400,
        )

    @staticmethod
    def _cache_key(
        *,
        city: str,
        locality: str,
        lat: float | None,
        lon: float | None,
    ) -> str:
        if lat is not None and lon is not None:
            return f"coord:{round(lat, 2)}:{round(lon, 2)}"
        return f"city:{city.strip().lower()}:{locality.strip().lower()}"

    async def get_air_reading(
        self,
        *,
        city: str = "",
        locality: str = "",
        lat: float | None = None,
        lon: float | None = None,
        use_modeled_fallback: bool = True,
    ) -> AirReading:
        """Fetch live air quality reading with TTL cache, fallback chain, and stale fallback."""
        now = self._clock()
        cache_key = self._cache_key(city=city, locality=locality, lat=lat, lon=lon)
        cached = self._fresh_cache.get(cache_key)
        if cached is not None:
            return cached.model_copy(
                update={"is_stale": is_reading_stale(cached.measured_at, now=now)}
            )

        owns_client = self._external_client is None
        client = self._external_client or httpx.AsyncClient(
            timeout=self._settings.http_timeout_seconds
        )
        try:
            coords = await self._resolve_coordinates(
                client, city=city, locality=locality, lat=lat, lon=lon
            )
            reading = await self._fetch_with_fallback(
                client,
                city=city or coords.label,
                coords=coords,
                now=now,
                use_modeled_fallback=use_modeled_fallback,
            )
        except (UpstreamServiceError, StationNotFoundError) as exc:
            stale_cached = self._stale_cache.get(cache_key)
            if stale_cached is not None and isinstance(exc, UpstreamServiceError):
                logger.warning("Serving cached reading as stale after upstream error: %s", exc)
                return stale_cached.model_copy(update={"is_stale": True})
            raise
        finally:
            if owns_client:
                await client.aclose()

        self._fresh_cache.set(cache_key, reading)
        self._stale_cache.set(cache_key, reading)
        return reading

    async def _resolve_coordinates(
        self,
        client: httpx.AsyncClient,
        *,
        city: str,
        locality: str,
        lat: float | None,
        lon: float | None,
    ) -> Coordinates:
        if lat is not None and lon is not None:
            label = locality.strip() or city.strip() or f"{lat:.2f}, {lon:.2f}"
            return Coordinates(lat=lat, lon=lon, label=label)
        return await geocode_location(client, city=city, locality=locality)

    async def _fetch_with_fallback(
        self,
        client: httpx.AsyncClient,
        *,
        city: str,
        coords: Coordinates,
        now: datetime,
        use_modeled_fallback: bool,
    ) -> AirReading:
        errors: list[Exception] = []

        async def _query_openaq() -> AirReading:
            return await fetch_from_openaq(
                client,
                coords=coords,
                api_key=self._settings.openaq_api_key,
                now=now,
            )

        async def _query_cpcb() -> AirReading:
            return await fetch_from_cpcb(
                client,
                city=city,
                coords=coords,
                api_key=self._settings.data_gov_in_api_key,
                now=now,
            )

        providers: tuple[tuple[str, Callable[[], Awaitable[AirReading]]], ...] = (
            ("OpenAQ", _query_openaq),
            ("CPCB", _query_cpcb),
        )
        for provider_name, query_fn in providers:
            try:
                return await query_fn()
            except ProviderConfigError as exc:
                logger.info("%s skipped: %s", provider_name, exc)
                errors.append(exc)
            except (StationNotFoundError, UpstreamServiceError) as exc:
                logger.warning("%s lookup failed: %s", provider_name, exc)
                errors.append(exc)

        if use_modeled_fallback:
            try:
                return await fetch_from_open_meteo(client, coords=coords, now=now)
            except UpstreamServiceError as exc:
                logger.warning("Open-Meteo fallback failed: %s", exc)
                errors.append(exc)

        has_no_station = any(isinstance(err, StationNotFoundError) for err in errors)
        if has_no_station and (
            all(isinstance(err, StationNotFoundError) for err in errors) or not use_modeled_fallback
        ):
            raise StationNotFoundError
        raise UpstreamServiceError(
            "Unable to fetch live air quality readings right now. Please try again."
        )
