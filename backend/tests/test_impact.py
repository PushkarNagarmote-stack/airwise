"""Unit tests for sourced impact calculations."""

from app.models.schemas import HomeSetup, HouseholdProfile
from app.services.impact import (
    build_impact_context,
    estimate_commute_swap_impact,
    estimate_cooking_impact,
    estimate_indoor_protection_impact,
)


def test_commute_swap_impact_calculates_round_trip_savings_for_car() -> None:
    estimate, basis = estimate_commute_swap_impact("car", 10.0)
    # 20 km round trip * (0.17 - 0.02) = 3.0 kg -> range 2.4–3.6 kg CO2/day
    assert "2.4–3.6 kg CO2/day" in estimate
    assert "20 km round trip" in basis


def test_commute_swap_impact_handles_two_wheeler_and_wfh() -> None:
    two_wheeler_est, _ = estimate_commute_swap_impact("two_wheeler", 8.0)
    assert "kg CO2/day" in two_wheeler_est

    wfh_est, _ = estimate_commute_swap_impact("wfh", 0.0)
    assert "Est." in wfh_est


def test_cooking_and_indoor_estimates_are_sourced() -> None:
    cook_est, cook_basis = estimate_cooking_impact("lpg")
    assert "Est." in cook_est
    assert "WHO" in cook_basis

    purifier_est, purifier_basis = estimate_indoor_protection_impact(True, False)
    assert "Est." in purifier_est
    assert "US EPA" in purifier_basis


def test_build_impact_context_contains_all_expected_keys() -> None:
    profile = HouseholdProfile(
        members=["adult", "child"],
        sensitive=["asthma"],
        commute="car",
        commute_km=12,
        home=HomeSetup(ac=True, purifier=False, cooking="lpg"),
    )
    ctx = build_impact_context(profile)
    assert set(ctx.keys()) == {
        "commute_swap",
        "cooking_air",
        "indoor_protection",
        "mask_fit",
    }
    for entry in ctx.values():
        assert entry["estimate"].startswith("Est.")
        assert len(entry["basis"]) > 10
