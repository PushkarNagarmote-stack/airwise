"""Unit tests for CPCB India National AQI calculations."""

import pytest

from app.models.schemas import Pollutants
from app.services.aqi import calculate_aqi, category_for_aqi, compute_sub_index


@pytest.mark.parametrize(
    ("pm25", "expected_category"),
    [
        (0.0, "Good"),
        (30.0, "Good"),
        (31.0, "Satisfactory"),
        (60.0, "Satisfactory"),
        (61.0, "Moderate"),
        (90.0, "Moderate"),
        (91.0, "Poor"),
        (120.0, "Poor"),
        (121.0, "Very Poor"),
        (250.0, "Very Poor"),
        (251.0, "Severe"),
        (450.0, "Severe"),
    ],
)
def test_pm25_category_boundaries(pm25: float, expected_category: str) -> None:
    aqi, category, dominant = calculate_aqi(Pollutants(pm25=pm25))
    assert category == expected_category
    assert dominant == "pm25"
    assert 0 <= aqi <= 500


def test_dominant_pollutant_picks_highest_sub_index() -> None:
    # pm25=20 -> Good (~33), pm10=280 -> Poor (~231), no2=30 -> Good (~38)
    aqi, category, dominant = calculate_aqi(Pollutants(pm25=20.0, pm10=280.0, no2=30.0))
    assert dominant == "pm10"
    assert category == "Poor"
    assert 201 <= aqi <= 300


def test_compute_sub_index_handles_no2_and_clamps_extreme_values() -> None:
    assert compute_sub_index("no2", 0.0) == 0
    assert compute_sub_index("no2", 40.0) == 50
    assert compute_sub_index("pm25", 900.0) == 500
    assert category_for_aqi(500) == "Severe"


def test_invalid_inputs_raise_value_error() -> None:
    with pytest.raises(ValueError, match="At least one pollutant"):
        calculate_aqi(Pollutants())

    with pytest.raises(ValueError, match="cannot be negative"):
        compute_sub_index("pm25", -1.0)

    with pytest.raises(ValueError, match="cannot be negative"):
        category_for_aqi(-5)
