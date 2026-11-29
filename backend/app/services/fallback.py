"""Rule-based fallback plan generator when Gemini is unavailable or fails validation."""

from typing import Final

from app.models.schemas import AirReading, DailyPlan, HouseholdProfile, LanguageCode, PlanItem
from app.services.impact import build_impact_context

_SENSITIVE_CAUTION_BY_LANG: Final[dict[LanguageCode, str]] = {
    "hi": (
        "बच्चों, बुजुर्गों या अस्थमा/हृदय संवेदनशीलता वाले सदस्यों के लिए बाहरी मेहनत "
        "सीमित रखें, जरूरी दवा पास रखें और लक्षण दिखने पर डॉक्टर से सलाह लें।"
    ),
    "mr": (
        "मुले, ज्येष्ठ नागरिक किंवा दमा/हृदयरोग असलेल्या सदस्यांनी बाहेरचे श्रम "
        "टाळावेत, औषधे जवळ ठेवावीत आणि त्रास झाल्यास डॉक्टरांचा सल्ला घ्यावा."
    ),
    "en": (
        "For children, elders, or anyone with asthma, heart conditions, or pregnancy, "
        "keep routine medication handy, avoid heavy outdoor exertion, and consult a "
        "doctor if symptoms appear."
    ),
}

_GENERAL_CAUTION_BY_LANG: Final[dict[LanguageCode, str]] = {
    "hi": "यदि सांस लेने में तकलीफ या आंखों में जलन महसूस हो, तो घर के अंदर रहें और डॉक्टर से सलाह लें।",
    "mr": "श्वास घेण्यास त्रास किंवा घशात खवखव जाणवल्यास घरात थांबा आणि डॉक्टरांचा सल्ला घ्या.",
    "en": "Stay attentive to sudden haze changes and consult a doctor if anyone feels breathless.",
}


def _is_high_pollution(air: AirReading) -> bool:
    return air.category in ("Poor", "Very Poor", "Severe")


def _has_sensitive_members(profile: HouseholdProfile) -> bool:
    active_sensitivities = [item for item in profile.sensitive if item != "none"]
    return bool(active_sensitivities) or "child" in profile.members or "elder" in profile.members


def _build_summary(air: AirReading, profile: HouseholdProfile) -> str:
    if profile.language == "hi":
        return (
            f"{air.station} के पास आज AQI {air.aqi} ({air.category}, मुख्य "
            f"{air.dominant.upper()}) है। नीचे आपके परिवार के लिए बुनियादी सुरक्षित योजना दी गई है।"
        )
    if profile.language == "mr":
        return (
            f"{air.station} जवळ आज AQI {air.aqi} ({air.category}, मुख्य "
            f"{air.dominant.upper()}) आहे। तुमच्या कुटुंबासाठी आजची मूलभूत सुरक्षित योजना खालीलप्रमाणे आहे."
        )
    return (
        f"Today's air near {air.station} is {air.category} (AQI {air.aqi}, "
        f"driven by {air.dominant.upper()}). Focus on reducing peak exposure."
    )


def _build_caution(air: AirReading, profile: HouseholdProfile) -> str:
    has_asthma_or_heart = any(
        item in ("asthma", "heart_condition", "pregnancy") for item in profile.sensitive
    )
    if has_asthma_or_heart or _has_sensitive_members(profile):
        return _SENSITIVE_CAUTION_BY_LANG[profile.language]
    if profile.language == "en" and _is_high_pollution(air):
        return (
            "Limit prolonged outdoor exertion today and consult a doctor if you notice "
            "persistent coughing, wheezing, or chest discomfort."
        )
    return _GENERAL_CAUTION_BY_LANG[profile.language]


def _build_routine_items(
    air: AirReading,
    profile: HouseholdProfile,
    impacts: dict[str, dict[str, str]],
) -> list[PlanItem]:
    items: list[PlanItem] = []
    if _is_high_pollution(air):
        items.append(
            PlanItem(
                title="Shift outdoor activity indoors",
                action="Avoid morning/evening jogs and keep children's play indoors today.",
                why=(
                    f"AQI is {air.aqi} ({air.category}), and heavier breathing "
                    "pulls fine particles deeper."
                ),
                impact="Est. lowers daily inhaled fine-particle dose",
                impact_basis=(
                    "Lower ventilation rate during indoor rest reduces total PM2.5 inhaled."
                ),
            )
        )
    else:
        items.append(
            PlanItem(
                title="Time outdoor errands midday",
                action="Plan walks or outdoor errands between late morning and mid-afternoon.",
                why=(
                    "Cooler early morning and late evening air often traps winter smog "
                    "near ground level."
                ),
                impact="Est. avoids peak morning/evening smog",
                impact_basis=(
                    "Diurnal boundary-layer mixing typically disperses ground-level "
                    "pollutants midday."
                ),
            )
        )

    if profile.commute != "wfh":
        commute_label = profile.commute.replace("_", " ")
        items.append(
            PlanItem(
                title="Wear a well-fitted N95 mask in transit",
                action=f"Use a snug N95/FFP2 mask during your {commute_label} commute.",
                why="Roadside corridors concentrate PM2.5 and NO2 right at breathing height.",
                impact=impacts["mask_fit"]["estimate"],
                impact_basis=impacts["mask_fit"]["basis"],
            )
        )
    else:
        items.append(
            PlanItem(
                title="Take short indoor stretch breaks",
                action=(
                    "Keep windows closed during rush hour and hydrate regularly "
                    "while working from home."
                ),
                why="Dry winter air and particulate irritation compound throat dryness.",
                impact="Est. reduces peak traffic-hour exposure",
                impact_basis=(
                    "Avoiding rush-hour outdoor travel prevents spike-hour particle inhalation."
                ),
            )
        )
    return items


def _build_indoor_items(
    profile: HouseholdProfile,
    impacts: dict[str, dict[str, str]],
) -> list[PlanItem]:
    if profile.home.purifier:
        primary = PlanItem(
            title="Run HEPA purifier in main bedroom",
            action=(
                "Keep doors/windows closed in one bedroom and run the purifier "
                "continuously on medium or auto."
            ),
            why="Creating one clean-air room lowers overnight particle exposure for the family.",
            impact=impacts["indoor_protection"]["estimate"],
            impact_basis=impacts["indoor_protection"]["basis"],
        )
    elif profile.home.ac:
        primary = PlanItem(
            title="Use AC on recirculation only",
            action=(
                "Keep windows sealed during peak smog and run AC fan on indoor "
                "recirculation if needed."
            ),
            why="Fresh-air intake pulls outdoor PM2.5 inside when outdoor AQI is elevated.",
            impact=impacts["indoor_protection"]["estimate"],
            impact_basis=impacts["indoor_protection"]["basis"],
        )
    else:
        primary = PlanItem(
            title="Wet-mop floors instead of dry sweeping",
            action="Use a damp cloth/mop daily and seal visible door gaps during hazy hours.",
            why="Dry sweeping resuspends settled PM10 and dust back into breathing air.",
            impact=impacts["indoor_protection"]["estimate"],
            impact_basis=impacts["indoor_protection"]["basis"],
        )

    cooking = PlanItem(
        title="Ventilate kitchen while cooking",
        action=(
            f"Run an exhaust fan or open a nearby window briefly while cooking "
            f"with {profile.home.cooking.upper()}."
        ),
        why="Cooking generates indoor ultrafine particles and NO2 on top of outdoor haze.",
        impact=impacts["cooking_air"]["estimate"],
        impact_basis=impacts["cooking_air"]["basis"],
    )
    return [primary, cooking]


def _build_swap_items(
    profile: HouseholdProfile,
    impacts: dict[str, dict[str, str]],
) -> list[PlanItem]:
    commute_action = (
        "Swap solo car/two-wheeler trips for metro, bus, or carpooling once or twice this week."
        if profile.commute in ("car", "two_wheeler")
        else "Keep bundling errands into fewer trips or using shared transit."
    )
    return [
        PlanItem(
            title="Choose cleaner commute where feasible",
            action=commute_action,
            why="Tailpipe exhaust adds directly to urban NO2 and secondary PM2.5.",
            impact=impacts["commute_swap"]["estimate"],
            impact_basis=impacts["commute_swap"]["basis"],
        ),
        PlanItem(
            title="Avoid burning incense, candles, or waste",
            action="Skip indoor incense/mosquito coils today and never burn dry leaves or trash.",
            why="Small indoor/neighborhood fires spike PM2.5 immediately around your home.",
            impact="Est. prevents sharp indoor PM2.5 spikes",
            impact_basis=(
                "Avoiding indoor combustion eliminates an avoidable local fine-particle source."
            ),
        ),
    ]


def build_fallback_plan(air: AirReading, profile: HouseholdProfile) -> DailyPlan:
    """Generate a deterministic, personalized DailyPlan using AQI rules and profile."""
    impacts = build_impact_context(profile)
    return DailyPlan(
        summary=_build_summary(air, profile),
        routine=_build_routine_items(air, profile, impacts),
        indoor_air=_build_indoor_items(profile, impacts),
        swaps=_build_swap_items(profile, impacts),
        caution=_build_caution(air, profile),
    )
