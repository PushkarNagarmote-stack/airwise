"""India National AQI (IND-AQI) calculation and category mapping.

All pollutant concentration breakpoints live in the single `AQI_BREAKPOINTS`
constants block below so they are auditable and never scattered across modules.
"""

from typing import Final

from app.models.schemas import AQICategory, PollutantName, Pollutants

# Source: Central Pollution Control Board (CPCB), "National Air Quality Index" (IND-AQI)
# technical specification for 24-hour average concentrations (in µg/m³).
# Format per band: (c_low, c_high, i_low, i_high)
# TODO: verify exact boundary rounding (e.g., 30 vs 31) and >upper-bound extrapolation
# against the latest CPCB IND-AQI official PDF before final submission.
AQI_BREAKPOINTS: Final[dict[PollutantName, tuple[tuple[float, float, int, int], ...]]] = {
    "pm25": (
        (0.0, 30.0, 0, 50),
        (30.0, 60.0, 51, 100),
        (60.0, 90.0, 101, 200),
        (90.0, 120.0, 201, 300),
        (120.0, 250.0, 301, 400),
        (250.0, 380.0, 401, 500),
    ),
    "pm10": (
        (0.0, 50.0, 0, 50),
        (50.0, 100.0, 51, 100),
        (100.0, 250.0, 101, 200),
        (250.0, 350.0, 201, 300),
        (350.0, 430.0, 301, 400),
        (430.0, 510.0, 401, 500),
    ),
    "no2": (
        (0.0, 40.0, 0, 50),
        (40.0, 80.0, 51, 100),
        (80.0, 180.0, 101, 200),
        (180.0, 280.0, 201, 300),
        (280.0, 400.0, 301, 400),
        (400.0, 520.0, 401, 500),
    ),
}

# Source: CPCB IND-AQI health breakpoint categories (0-500 scale).
AQI_CATEGORY_BANDS: Final[tuple[tuple[int, AQICategory], ...]] = (
    (50, "Good"),
    (100, "Satisfactory"),
    (200, "Moderate"),
    (300, "Poor"),
    (400, "Very Poor"),
    (500, "Severe"),
)


def compute_sub_index(pollutant: PollutantName, concentration: float) -> int:
    """Compute the CPCB AQI sub-index (0-500) for a single pollutant concentration."""
    if concentration < 0:
        raise ValueError(f"Concentration for {pollutant} cannot be negative: {concentration}")

    bands = AQI_BREAKPOINTS[pollutant]
    for c_low, c_high, i_low, i_high in bands:
        if concentration <= c_high:
            if c_high == c_low:
                return i_high
            ratio = (concentration - c_low) / (c_high - c_low)
            sub_index = i_low + ratio * (i_high - i_low)
            return min(500, max(0, round(sub_index)))

    # Concentrations above the top CPCB band clamp at the maximum 500 index.
    return 500


def category_for_aqi(aqi: int) -> AQICategory:
    """Map a numeric AQI (0-500) to its India National AQI category."""
    if aqi < 0:
        raise ValueError(f"AQI cannot be negative: {aqi}")
    for upper_bound, category in AQI_CATEGORY_BANDS:
        if aqi <= upper_bound:
            return category
    return "Severe"


def calculate_aqi(pollutants: Pollutants) -> tuple[int, AQICategory, PollutantName]:
    """Compute overall AQI, category, and dominant pollutant from available readings."""
    sub_indices: dict[PollutantName, int] = {}
    if pollutants.pm25 is not None:
        sub_indices["pm25"] = compute_sub_index("pm25", pollutants.pm25)
    if pollutants.pm10 is not None:
        sub_indices["pm10"] = compute_sub_index("pm10", pollutants.pm10)
    if pollutants.no2 is not None:
        sub_indices["no2"] = compute_sub_index("no2", pollutants.no2)

    if not sub_indices:
        raise ValueError("At least one pollutant reading (pm25, pm10, or no2) is required.")

    dominant: PollutantName = max(sub_indices, key=lambda name: sub_indices[name])
    overall_aqi = sub_indices[dominant]
    return overall_aqi, category_for_aqi(overall_aqi), dominant
