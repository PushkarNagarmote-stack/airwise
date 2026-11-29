"""Sourced impact estimation helpers for AirWise suggestions.

All emission factors and exposure estimates live in the single constants block
below so every impact claim is transparent, auditable, and clearly marked as an
estimate.
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Final

if TYPE_CHECKING:
    from app.models.schemas import CommuteMode, CookingFuel, HouseholdProfile

# ---------------------------------------------------------------------------
# Shared numeric thresholds
# ---------------------------------------------------------------------------
#: Minimum daily CO2 saving (kg) to report a range instead of a qualitative label.
_MIN_REPORTABLE_SAVING_KG: Final[float] = 0.1

# ---------------------------------------------------------------------------
# SOURCED IMPACT CONSTANTS BLOCK
# ---------------------------------------------------------------------------
# Source 1 (Transport tailpipe CO2): India GHG Program (WRI India) / UK DEFRA
# passenger transport conversion factors (kg CO2e per passenger-km).
# Values are indicative regional averages; exact fleet-weighted figures should be
# verified against the latest India GHG Program / DEFRA tables for production use.
EMISSION_FACTORS_KG_CO2_PER_KM: Final[dict[CommuteMode, float]] = {
    "car": 0.17,
    "two_wheeler": 0.05,
    "bus": 0.03,
    "metro": 0.02,
    "cycle": 0.0,
    "walk": 0.0,
    "wfh": 0.0,
}

# Source 2 (Indoor exposure & filtration): WHO Household Air Pollution guidelines
# and US EPA guidance on portable HEPA air cleaners and N95/FFP2 respirators.
# Indoor-outdoor infiltration ratios are global estimates; Indian urban values may differ.
IMPACT_GUIDANCE_BASES: Final[dict[str, str]] = {
    "commute_shift": (
        "Estimated from round-trip commute distance using indicative passenger-km "
        "emission factors (India GHG Program / DEFRA; unverified regional averages)."
    ),
    "cooking_ventilation": (
        "Based on WHO indoor air quality guidance: exhaust ventilation and induction "
        "cooking avoid combustion particles compared with open-flame/solid fuels."
    ),
    "hepa_purifier": (
        "Based on US EPA portable air cleaner guidance: properly sized HEPA units "
        "reduce indoor fine particles when windows stay closed during high smog."
    ),
    "n95_mask": (
        "N95/FFP2 respirators are rated to filter at least 95% of airborne particles "
        "in lab tests when worn with a proper seal (real-world reduction varies by fit)."
    ),
}


def estimate_commute_swap_impact(commute: CommuteMode, commute_km: float) -> tuple[str, str]:
    """Return `(short_estimate, basis)` for shifting a daily round-trip commute."""
    round_trip_km = max(0.0, commute_km) * 2.0
    if commute in ("car", "two_wheeler") and round_trip_km > 0:
        current_factor = EMISSION_FACTORS_KG_CO2_PER_KM[commute]
        transit_factor = EMISSION_FACTORS_KG_CO2_PER_KM["metro"]
        saved_kg = max(0.0, round_trip_km * (current_factor - transit_factor))
        low = round(saved_kg * 0.8, 1)
        high = round(saved_kg * 1.2, 1)
        if high < _MIN_REPORTABLE_SAVING_KG:
            return (
                "Est. small CO2 & tailpipe reduction",
                IMPACT_GUIDANCE_BASES["commute_shift"],
            )
        return (
            f"Est. ~{low:.1f}–{high:.1f} kg CO2/day saved vs {commute.replace('_', ' ')}",
            (
                f"{IMPACT_GUIDANCE_BASES['commute_shift']} "
                f"Calculated over ~{round_trip_km:.0f} km round trip."
            ),
        )

    if commute in ("walk", "cycle") and round_trip_km > 0:
        return (
            "Est. lower inhaled PM during commute",
            IMPACT_GUIDANCE_BASES["n95_mask"],
        )

    return (
        "Est. avoids peak traffic emissions",
        IMPACT_GUIDANCE_BASES["commute_shift"],
    )


def estimate_cooking_impact(cooking: CookingFuel) -> tuple[str, str]:
    """Return `(short_estimate, basis)` for indoor cooking air quality."""
    if cooking == "induction":
        return (
            "Est. avoids indoor combustion smoke",
            IMPACT_GUIDANCE_BASES["cooking_ventilation"],
        )
    if cooking == "other":
        return (
            "Est. noticeable drop in indoor smoke",
            IMPACT_GUIDANCE_BASES["cooking_ventilation"],
        )
    return (
        "Est. cuts kitchen NO2 & ultrafine spikes",
        IMPACT_GUIDANCE_BASES["cooking_ventilation"],
    )


def estimate_indoor_protection_impact(
    has_purifier: bool,
    has_ac: bool,
) -> tuple[str, str]:
    """Return `(short_estimate, basis)` for indoor particle control."""
    if has_purifier:
        return (
            "Est. cleaner indoor bedroom air",
            IMPACT_GUIDANCE_BASES["hepa_purifier"],
        )
    if has_ac:
        return (
            "Est. limits outdoor smog infiltration",
            (
                "Recirculation mode with cleaned filters reduces outdoor particle entry "
                "compared with open windows."
            ),
        )
    return (
        "Est. reduces indoor dust & smog entry",
        "Wet mopping and sealing drafts limit outdoor PM settling indoors (qualitative estimate).",
    )


def build_impact_context(profile: HouseholdProfile) -> dict[str, dict[str, str]]:
    """Build sourced impact hints passed to both Gemini prompts and rule-based fallback."""
    commute_short, commute_basis = estimate_commute_swap_impact(profile.commute, profile.commute_km)
    cooking_short, cooking_basis = estimate_cooking_impact(profile.home.cooking)
    indoor_short, indoor_basis = estimate_indoor_protection_impact(
        has_purifier=profile.home.purifier, has_ac=profile.home.ac
    )
    return {
        "commute_swap": {"estimate": commute_short, "basis": commute_basis},
        "cooking_air": {"estimate": cooking_short, "basis": cooking_basis},
        "indoor_protection": {"estimate": indoor_short, "basis": indoor_basis},
        "mask_fit": {
            "estimate": "Est. strong PM2.5 reduction outdoors",
            "basis": IMPACT_GUIDANCE_BASES["n95_mask"],
        },
    }
