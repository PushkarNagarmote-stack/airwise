# APP FLOW: AirWise

**Related:** PRD.md, TRD.md, UI_UX_DESIGN.md

---

## 1. Screens
1. **Landing / Onboarding** (profile form)
2. **Loading** (fetching air data, generating plan)
3. **Dashboard** (air card + Today's Plan + chat)
4. **Error / Empty states** (inline banners, not separate pages)

## 2. Main User Journey
```
Open app
   |
   v
Onboarding: location + household + commute + home
   |
   v  (submit)
Loading: "Checking live air quality near you..."
   |
   +--> Fetch air data (backend)
   |        |-- success --> continue
   |        |-- no nearby station --> show "no station" banner, ask for nearby city
   |        |-- API down --> show last cached data (stale banner) or error
   |
   v
Generate plan (backend -> Gemini)
   |-- valid JSON --> show AI plan
   |-- invalid/failed --> show rule-based plan (labeled)
   |
   v
Dashboard
   |-- Air card (AQI, category, dominant pollutant, station, time)
   |-- Plan tabs/cards: Routine | Indoor Air | Greener Swaps
   |-- Each card: Action, Why, Impact
   |-- Chat box for follow-up questions
   |-- "Edit profile" returns to onboarding (data kept)
```

## 3. Step-by-Step Detail

### Step 1: Onboarding
| Field | Type | Required |
|---|---|---|
| City | Searchable select / text | Yes |
| Locality | Text | Optional |
| "Use my location" | Button (browser geolocation) | Optional |
| Household members | Multi-select: child, adult, elder | Yes (at least 1) |
| Sensitivities | Multi-select: asthma, heart condition, pregnancy, none | Optional |
| Commute mode | Select: walk, cycle, two-wheeler, car, bus, metro, WFH | Yes |
| Commute distance | Number (km) | If not WFH |
| Home setup | Toggles: AC, air purifier; Select: cooking fuel (LPG, induction, other) | Optional |
| Language | EN / HI / MR | Optional (stretch) |

Validation: city required, at least one household member, distance between 0 and 200 km.

### Step 2: Loading
- Show 2-3 progress messages: "Fetching live readings", "Personalizing your plan"
- Timeout at ~15 s, then show retry with the rule-based plan as fallback

### Step 3: Dashboard
- **Air card:** AQI number, category color, dominant pollutant, station name and distance, source, "Updated X min ago"
- **Stale banner** if data is older than 3 hours
- **Plan summary:** one sentence for today
- **Three sections** with 2-4 suggestion cards each
- **Caution note** for sensitive members
- **Chat:** input, suggested chips ("Is it safe to jog today?", "Do I need a purifier?")

### Step 4: Chat
- User sends a question, backend answers grounded in the current air data and profile
- Reply shows a typing state and handles failure with "Couldn't answer right now. Try again."

## 4. State Handling
| State | UI behavior |
|---|---|
| Loading | Skeleton cards |
| No nearby station | Banner: "No monitoring station near this location. Try a nearby city." |
| Stale data | Yellow banner with timestamp |
| API failure | Show cached data if any, otherwise an error with Retry |
| LLM failure | Rule-based plan with label "Basic plan (AI unavailable)" |
| Rate limited | "Too many requests, try again in a minute." |
| Offline | "You appear to be offline." |

## 5. Data Flow Summary
1. Frontend sends profile + location to `POST /api/plan`
2. Backend fetches live air data (cache first)
3. Backend builds the prompt from real data + profile
4. Gemini returns structured JSON, backend validates it
5. Backend returns `{ air, plan, generated_by }`
6. Frontend renders the dashboard

## 6. Navigation
Single page app. Views switch by state (no heavy routing): `onboarding` -> `loading` -> `dashboard`. Profile is kept in memory (and optionally `localStorage` on the user's own browser for convenience). No accounts.
