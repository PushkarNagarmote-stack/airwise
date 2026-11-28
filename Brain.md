# Brain.md: AirWise Project Context

> Read this file first. It is the single source of truth for any AI coding assistant working on this repo. If something here conflicts with a chat message, ask before changing course.

---

## 1. What We're Building
**AirWise** is a GenAI-powered web assistant for Hack2skill **PromptWars Virtual Challenge 6: Urban Air Quality Assistant**. It helps families and communities handle winter smog by turning **live air quality data** plus a **household profile** into personalized, explained actions: low-emission routines, indoor air hacks, and sustainable swaps.

Full details: `docs/PRD.md`, `docs/TRD.md`, `docs/APP_FLOW.md`, `docs/UI_UX_DESIGN.md`.

## 2. Non-Negotiable Rules
1. **Pollutant values must come from a real public API** (OpenAQ / CPCB). NEVER generate, mock, or hardcode AQI values in production code. Test fixtures are allowed only inside `tests/`.
2. **Gemini explains, it does not supply data.** The prompt gets real readings and the profile, and Gemini must not invent numbers.
3. **No API keys in the frontend.** All third-party calls go through the backend.
4. **Always show source and timestamp** for air data. Show a stale banner if the data is older than 3 hours.
5. **Impact figures must come from `impact.py` constants with a cited source.** No unsourced numbers.
6. **Every error path has a visible, honest UI state** (no station, stale, API down, LLM failure, rate limit).
7. **Health wording stays general.** No diagnoses. Add a "consult a doctor" note for sensitive groups.
8. **Web app only. Individual entry.** No native mobile.

## 2.1 Deliverables Checklist (for the challenge)
- [ ] Deployed public URL works end to end
- [ ] GitHub repo with clear README
- [ ] Code quality: typed, linted, tested, modular
- [ ] LinkedIn post: thought process, architecture, AI usage, prompt evolution (casual and relatable style, post at 7 PM IST)

## 3. Tech Stack
- **Frontend:** React 18 + TypeScript + Vite, Tailwind (or CSS modules)
- **Backend:** FastAPI, Python 3.11+, Pydantic, pydantic-settings
- **AI:** Gemini Flash via `google-genai`, structured JSON output
- **Data:** OpenAQ / CPCB (primary), Open-Meteo (labeled fallback only)
- **Cache:** `cachetools` TTL (5-10 min)
- **Tests:** pytest + httpx; Vitest + Testing Library
- **Quality:** Ruff, mypy, ESLint, Prettier
- **Deploy:** Google Cloud Run (and Vercel for frontend if preferred)

## 4. Folder Map
```
backend/app/{main.py, config.py, routers/, services/, models/, core/}
backend/tests/
frontend/src/{api/, components/, hooks/, types/, styles/}
docs/
```
Service responsibilities:
- `air_client.py`: fetch and normalize readings
- `aqi.py`: category logic
- `prompts.py`: build prompts (the only place prompts live)
- `gemini.py`: call the model, validate output
- `impact.py`: sourced impact calculations
- `fallback.py`: rule-based plan if the LLM fails

## 5. Coding Conventions
- Type hints on every Python function; TypeScript strict mode, no `any`
- Small functions, one responsibility per module
- No secrets in code; use `.env` and provide `.env.example`
- Docstrings on public functions; comments explain *why*, not *what*
- Handle every external call with timeout, retry (max 1), and error mapping
- Keep prompts as named constants, versioned in `prompts.py`
- Commit messages: `type: short description` (feat, fix, test, docs, refactor)

## 6. Output Rules for the AI Assistant (how to help me)
- Give **complete file replacements**, not partial diffs
- Give **literal, step-by-step instructions** (exact commands, exact file paths)
- Ask before adding new dependencies
- After each change, say which tests to run
- Flag anything that might break the deployment

## 7. Environment Variables
```
GEMINI_API_KEY=
OPENAQ_API_KEY=
DATA_GOV_IN_API_KEY=
ALLOWED_ORIGIN=
CACHE_TTL_SECONDS=600
```

## 8. Build Order
1. Backend skeleton + `/api/health`
2. `air_client.py` + `aqi.py` + tests
3. `/api/air` endpoint
4. `prompts.py` + `gemini.py` + `fallback.py` + tests
5. `/api/plan` endpoint
6. Frontend onboarding + dashboard
7. Chat endpoint + UI
8. Error states, accessibility pass, README
9. Dockerize, deploy, smoke test
10. Stretch: language toggle, exposure score
11. LinkedIn post

## 9. Current Status
- [x] PRD, TRD, App Flow, UI/UX, Brain written
- [ ] Verify API key requirements and rate limits (OpenAQ, data.gov.in)
- [ ] Backend skeleton
- [ ] Frontend skeleton

## 10. Open Questions
- Which air data source is primary (OpenAQ vs CPCB)? Decide after checking keys and station coverage
- Verified emission factors for the impact calculations
- Which languages to ship (EN only vs EN + HI + MR)

## 11. Prompt Evolution Log (for the LinkedIn post)
Record each major prompt change here: what changed, why, and what improved.
| Version | Change | Result |
|---|---|---|
| v1 | Initial prompt with readings + profile | |
