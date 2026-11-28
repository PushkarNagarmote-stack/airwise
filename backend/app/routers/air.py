"""Air quality endpoint router."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request

from app.core.errors import AirWiseError
from app.core.rate_limit import require_rate_limit
from app.models.schemas import AirReading
from app.services.air_client import AirQualityService

router = APIRouter(prefix="/api", tags=["air"])


def get_air_service(request: Request) -> AirQualityService:
    """Resolve the shared AirQualityService instance from application state."""
    service: AirQualityService = request.app.state.air_service
    return service


@router.get(
    "/air",
    response_model=AirReading,
    dependencies=[Depends(require_rate_limit)],
    summary="Fetch live air quality for a city or coordinates",
)
async def get_air_quality(
    air_service: Annotated[AirQualityService, Depends(get_air_service)],
    city: str = Query(default="", max_length=120),
    locality: str = Query(default="", max_length=120),
    lat: float | None = Query(default=None, ge=-90.0, le=90.0),
    lon: float | None = Query(default=None, ge=-180.0, le=180.0),
) -> AirReading:
    """Fetch normalized live air quality readings from OpenAQ, CPCB, or labeled fallback."""
    has_city = bool(city.strip())
    has_both_coords = lat is not None and lon is not None
    has_partial_coords = (lat is not None) != (lon is not None)

    if has_partial_coords or (not has_city and not has_both_coords):
        raise AirWiseError(
            "Provide a city name or both latitude and longitude.",
            status_code=400,
            error_code="invalid_location",
        )

    return await air_service.get_air_reading(
        city=city,
        locality=locality,
        lat=lat,
        lon=lon,
    )
