# PRD: AirWise (Urban Air Quality Assistant)

**Event:** Hack2skill PromptWars Virtual, Challenge 6
**Status:** Draft v1 | **Owner:** Pushkar | **Type:** Individual entry, web app

---

## 1. Problem Statement
Families in Indian cities face severe winter smog every year. Generic AQI numbers don't tell them what to actually do. They need personalized, real-time guidance on daily routines, indoor air quality, and greener alternatives, with a clear explanation of the impact of each choice.

## 2. Goal
Build a GenAI-powered web assistant that takes **live air quality data** plus a **household profile** and returns **personalized, explained actions** for the day.

### Success Criteria (mapped to judging)
| Criterion | How we meet it |
|---|---|
| Real-time credible data | Live readings from OpenAQ / CPCB. Never AI-generated. |
| Personalization | Advice changes by location, household members, commute, home type |
| Direct impact explained | Every suggestion carries an "Impact" line with a cited basis |
| Code quality (automated) | Typed, modular, tested, documented, linted |
| Working prototype (manual) | Deployed URL, end-to-end flow, graceful error states |
| Documentation | README + mandatory LinkedIn post (thought process, architecture, AI usage, prompt evolution) |

## 3. Target Users
1. **Parent of young children** (outdoor play, school commute)
2. **Household with elderly or respiratory-sensitive members**
3. **Daily commuter** (two-wheeler, car, bus, metro, walk)
4. **Working professional** (WFH or office, AC/purifier owner or not)

## 4. Scope

### In Scope (MVP)
- Onboarding profile (city/locality, household, commute, home setup, cooking fuel)
- Live AQI and pollutant readings (PM2.5, PM10, NO2 where available) with source and timestamp
- AI-generated "Today's Plan" in three sections:
  1. **Routine** (low-emission daily routine)
  2. **Indoor Air** (indoor air quality hacks)
  3. **Greener Swaps** (sustainable alternatives)
- Per-suggestion **Impact explainer**
- Chat follow-ups ("Is it safe to jog today?")
- Honest states: stale data, no nearby station, API failure

### Stretch (only if MVP is solid)
- Hindi / Marathi output toggle
- Exposure score (before vs after following the plan)
- Family-member-specific cards
- Shareable plan summary

### Out of Scope
- Native mobile app
- User accounts / database
- Medical diagnosis or treatment advice
- Forecasting beyond what the data API provides

## 5. Functional Requirements
| ID | Requirement | Priority |
|---|---|---|
| FR-1 | User can enter city/locality and household profile | P0 |
| FR-2 | System fetches live pollutant data from a public API | P0 |
| FR-3 | UI shows AQI category, dominant pollutant, station name, last-updated time | P0 |
| FR-4 | AI generates a structured plan (Routine, Indoor Air, Greener Swaps) from real data + profile | P0 |
| FR-5 | Each suggestion includes an impact explanation | P0 |
| FR-6 | If data is missing or stale (>3 h), UI says so and does not invent values | P0 |
| FR-7 | Chat follow-up grounded in the same data + profile | P1 |
| FR-8 | Language toggle (EN / HI / MR) | P2 |
| FR-9 | Exposure score before/after | P2 |

## 5.1 Non-Functional Requirements
- Plan generation under ~8 s on a normal connection
- Fully responsive (mobile-first)
- WCAG AA contrast, keyboard navigable, ARIA labels
- No API keys in the frontend bundle
- Rate limiting on backend endpoints

## 6. Principles
1. **AI explains, data decides.** Gemini never produces pollutant values.
2. **Be honest about uncertainty.** Show source, timestamp, and gaps.
3. **Health-safe wording.** Advice is general guidance with a "consult a doctor" note for sensitive groups.
4. **Impact must be traceable.** Emission/exposure figures come from a constants file with cited sources.

## 7. Risks
| Risk | Mitigation |
|---|---|
| No station near the user's locality | Fall back to the nearest station within a set radius, and show the distance |
| API rate limits or downtime | Cache responses (5-10 min), show last known data with a stale banner |
| LLM returns invalid JSON | Schema validation and one retry, then a rule-based fallback plan |
| Impact numbers look made up | Only use sourced factors, show "estimate" wording |
| API key requirements | Verify key requirements for OpenAQ / data.gov.in early; keep Open-Meteo only as a labeled fallback |

## 8. Deliverables
- Deployed web app (public URL)
- GitHub repo with README
- LinkedIn post (casual and relatable style), published at 7 PM IST
