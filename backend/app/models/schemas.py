"""Core Pydantic schemas shared across routers and services."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, model_validator

AQICategory = Literal["Good", "Satisfactory", "Moderate", "Poor", "Very Poor", "Severe"]
PollutantName = Literal["pm25", "pm10", "no2"]
HouseholdMember = Literal["child", "adult", "elder"]
Sensitivity = Literal["asthma", "heart_condition", "pregnancy", "none"]
CommuteMode = Literal["walk", "cycle", "two_wheeler", "car", "bus", "metro", "wfh"]
CookingFuel = Literal["lpg", "induction", "other"]
LanguageCode = Literal["en", "hi", "mr"]


class HealthResponse(BaseModel):
    """Response payload for GET /api/health."""

    status: Literal["ok"] = "ok"
    version: str = "0.2.0"


class ErrorResponse(BaseModel):
    """Standard error response payload."""

    error: str
    detail: str


class Pollutants(BaseModel):
    """Measured pollutant concentrations in µg/m³."""

    pm25: float | None = Field(default=None, ge=0.0)
    pm10: float | None = Field(default=None, ge=0.0)
    no2: float | None = Field(default=None, ge=0.0)


class AirReading(BaseModel):
    """Normalized air quality reading returned by /api/air and embedded in /api/plan."""

    station: str
    distance_km: float = Field(ge=0.0)
    source: str
    measured_at: datetime
    is_stale: bool
    pollutants: Pollutants
    aqi: int = Field(ge=0, le=500)
    category: AQICategory
    dominant: PollutantName


class LocationInput(BaseModel):
    """Location selection from onboarding or browser geolocation."""

    city: str = Field(default="", max_length=120)
    locality: str = Field(default="", max_length=120)
    lat: float | None = Field(default=None, ge=-90.0, le=90.0)
    lon: float | None = Field(default=None, ge=-180.0, le=180.0)

    @model_validator(mode="after")
    def validate_location_presence(self) -> "LocationInput":
        """Ensure either city or a complete lat/lon pair is provided."""
        has_city = bool(self.city.strip())
        has_partial_coords = (self.lat is not None) != (self.lon is not None)
        has_both_coords = self.lat is not None and self.lon is not None
        if has_partial_coords:
            raise ValueError("Provide both latitude and longitude together.")
        if not has_city and not has_both_coords:
            raise ValueError("Provide a city name or coordinates.")
        return self


class HomeSetup(BaseModel):
    """Home appliances and cooking fuel details."""

    ac: bool = False
    purifier: bool = False
    cooking: CookingFuel = "lpg"


class HouseholdProfile(BaseModel):
    """Household profile submitted during onboarding."""

    members: list[HouseholdMember] = Field(min_length=1, max_length=6)
    sensitive: list[Sensitivity] = Field(default_factory=list, max_length=4)
    commute: CommuteMode
    commute_km: float = Field(default=0.0, ge=0.0, le=200.0)
    home: HomeSetup = Field(default_factory=HomeSetup)
    language: LanguageCode = "en"


class PlanRequest(BaseModel):
    """Request payload for POST /api/plan."""

    location: LocationInput
    profile: HouseholdProfile


class PlanItem(BaseModel):
    """Single actionable recommendation with health reasoning and impact estimate."""

    title: str = Field(min_length=1, max_length=120)
    action: str = Field(min_length=1, max_length=320)
    why: str = Field(min_length=1, max_length=320)
    impact: str = Field(min_length=1, max_length=320)
    impact_basis: str = Field(default="", max_length=360)


class DailyPlan(BaseModel):
    """Structured daily plan divided into Routine, Indoor Air, and Greener Swaps."""

    summary: str = Field(min_length=1, max_length=400)
    routine: list[PlanItem] = Field(min_length=1, max_length=5)
    indoor_air: list[PlanItem] = Field(min_length=1, max_length=5)
    swaps: list[PlanItem] = Field(min_length=1, max_length=5)
    caution: str = Field(min_length=1, max_length=400)


class PlanResponse(BaseModel):
    """Response payload for POST /api/plan."""

    air: AirReading
    plan: DailyPlan
    generated_by: Literal["gemini", "fallback"]


class ChatRequest(BaseModel):
    """Request payload for POST /api/chat."""

    message: str = Field(min_length=1, max_length=500)
    profile: HouseholdProfile
    air: AirReading


class ChatResponse(BaseModel):
    """Response payload for POST /api/chat."""

    reply: str = Field(min_length=1)
