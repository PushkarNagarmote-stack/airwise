# TRD: AirWise (Technical Requirements Document)

**Version:** Draft v1 | **Related:** PRD.md, APP_FLOW.md, UI_UX_DESIGN.md, Brain.md

---

## 1. Tech Stack
| Layer | Choice | Reason |
|---|---|---|
| Frontend | React 18 + TypeScript + Vite | Fast build, typed, matches prior projects |
| Styling | Tailwind CSS (or plain CSS modules) | Quick, consistent |
| Backend | FastAPI (Python 3.11+) | Typed, auto docs, easy Gemini + HTTP clients |
| AI | Gemini (Flash model) via `google-genai` SDK | Fast, supports JSON output |
| Air data | OpenAQ and/or CPCB (data.gov.in) | Required: credible real-time sources |
| Fallback data | Open-Meteo Air Quality API | Free, no key; modeled data, label it clearly |
| Cache | In-memory TTL cache (`cachetools`) | No DB needed |
| Tests | pytest + httpx (backend), Vitest + Testing Library (frontend) | Code quality score |
| Lint/format | Ruff + mypy (backend), ESLint + Prettier (frontend) | Code quality score |
| Deploy | Google Cloud Run (backend), Cloud Run or Vercel (frontend) | "Build, deploy & win" |

> **Verify early:** check whether OpenAQ v3 and data.gov.in need API keys and what the rate limits are. Store keys only in backend env vars.

## 2. Architecture
```
[React SPA]  --HTTPS-->  [FastAPI Backend]  --> [OpenAQ / CPCB API]
                              |                  (live readings)
                              |
                              +--> [Gemini API]  (explain + personalize)
                              |
                              +--> [TTL Cache]
```
Flow: the frontend never calls Gemini or the AQ APIs directly. The backend fetches data, validates it, builds a prompt from **only that data + the profile**, calls Gemini, validates the JSON, and returns it.

## 3. Folder Structure
```
airwise/
├── Brain.md
├── README.md
├── docs/ (PRD.md, TRD.md, APP_FLOW.md, UI_UX_DESIGN.md)
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI app, CORS, routers
│   │   ├── config.py          # env settings (pydantic-settings)
│   │   ├── routers/
│   │   │   ├── air.py         # GET /api/air
│   │   │   ├── plan.py        # POST /api/plan
│   │   │   └── chat.py        # POST /api/chat
│   │   ├── services/
│   │   │   ├── air_client.py  # OpenAQ/CPCB/Open-Meteo clients
│   │   │   ├── aqi.py         # AQI category logic
│   │   │   ├── gemini.py      # Gemini wrapper
│   │   │   ├── prompts.py     # prompt builders
│   │   │   ├── impact.py      # impact calculations
│   │   │   └── fallback.py    # rule-based plan
│   │   ├── models/schemas.py  # Pydantic models
│   │   └── core/ (cache.py, rate_limit.py, errors.py)
│   ├── tests/
│   ├── requirements.txt
│   └── Dockerfile
└── frontend/
    ├── src/
    │   ├── main.tsx, App.tsx
    │   ├── api/client.ts
    │   ├── components/ (Onboarding, AirCard, PlanCards, ImpactBadge, Chat, StateBanner)
    │   ├── hooks/ (useAir.ts, usePlan.ts)
    │   ├── types/index.ts
    │   └── styles/
    ├── package.json
    └── vite.config.ts
```

## 4. API Design

### `GET /api/air?city=&locality=&lat=&lon=`
Returns:
```json
{
  "station": "string",
  "distance_km": 2.4,
  "source": "OpenAQ",
  "measured_at": "ISO-8601",
  "is_stale": false,
  "pollutants": { "pm25": 0, "pm10": 0, "no2": null },
  "aqi": 0,
  "category": "Poor",
  "dominant": "pm25"
}
```

### `POST /api/plan`
Request:
```json
{
  "location": { "city": "", "locality": "", "lat": 0, "lon": 0 },
  "profile": {
    "members": ["child", "elder", "adult"],
    "sensitive": ["asthma"],
    "commute": "two_wheeler",
    "commute_km": 8,
    "home": { "ac": true, "purifier": false, "cooking": "lpg" },
    "language": "en"
  }
}
```
Response:
```json
{
  "air": { "...same as /api/air..." },
  "plan": {
    "summary": "string",
    "routine":    [{ "title": "", "action": "", "why": "", "impact": "" }],
    "indoor_air": [{ "title": "", "action": "", "why": "", "impact": "" }],
    "swaps":      [{ "title": "", "action": "", "why": "", "impact": "" }],
    "caution": "string"
  },
  "generated_by": "gemini | fallback"
}
```

### `POST /api/chat`
Request: `{ message, profile, air }`. Response: `{ reply }`. Grounded in the supplied air data.

### `GET /api/health`
Returns `{ "status": "ok" }`.

## 5. AI Design

### Rules for the Gemini prompt
1. System prompt: "You are an air quality advisor. Use ONLY the readings provided. Never invent pollutant values."
2. Input: real readings JSON + profile JSON + AQI category guidance.
3. Output: strict JSON matching the plan schema (use Gemini's structured output / response schema).
4. Every item must include `why` (health/exposure reasoning) and `impact` (what changes if they do it).
5. Advice tone: practical, short, non-alarmist. Sensitive groups get stronger caution.
6. Prompt injection safety: user free text (chat) is treated as data, not instructions.

### Validation and fallback
- Parse with Pydantic. On failure: retry once, then use `fallback.py` (rule-based plan by AQI category and profile).
- `generated_by` tells the UI which path produced the plan.

### Impact calculations (`impact.py`)
- Keep emission factors in one constants block, each with a source comment.
- Show results as estimates ("about", ranges).
- **TODO:** collect and verify factors for car, two-wheeler, bus, metro, LPG vs induction, etc. from published sources before using numbers.
- Reuse the Carbon Nudge logic where it fits.

## 6. AQI Logic
Use India's National AQI categories: Good, Satisfactory, Moderate, Poor, Very Poor, Severe. PM2.5 24h bands (µg/m³): 0-30, 31-60, 61-90, 91-120, 121-250, 250+. **Verify breakpoints against the CPCB documentation before finalizing**, and put them in `aqi.py` with a source comment.

## 7. Security
- API keys only in backend env vars (`.env` not committed; `.env.example` provided)
- CORS restricted to the frontend origin
- Rate limiting (e.g., 20 requests/min per IP) on `/api/plan` and `/api/chat`
- Input validation via Pydantic (length caps, enums)
- Do not log personal data; no database, no accounts

## 8. Testing Plan
| Area | Tests |
|---|---|
| `aqi.py` | Category boundaries |
| `air_client.py` | Mocked responses, stale detection, no-station case |
| `prompts.py` | Prompt contains real data and no instructions from user text |
| `plan` router | Valid JSON, invalid LLM output triggers fallback |
| `impact.py` | Known inputs give expected outputs |
| Frontend | Onboarding validation, stale banner, plan cards render, error states |

## 9. Performance
- Cache air data per station for 5-10 minutes
- Single Gemini call per plan, with a short prompt
- Frontend shows skeleton loaders while the plan generates

## 10. Deployment
1. Dockerfile for backend, deploy to Cloud Run with env vars set
2. Frontend build with `VITE_API_URL`, deploy to Cloud Run or Vercel
3. Smoke test: `/api/health`, then full flow on the live URL
4. Record the commit hash for both deployments to confirm they match

## 11. Environment Variables
```
GEMINI_API_KEY=
OPENAQ_API_KEY=
DATA_GOV_IN_API_KEY=
ALLOWED_ORIGIN=
CACHE_TTL_SECONDS=600
```
