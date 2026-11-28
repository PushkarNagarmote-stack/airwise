# LinkedIn Post Draft — AirWise (PromptWars Challenge 6)

> Suggested posting time: **7:00 PM IST**

---

Every winter, AQI numbers shoot past 200–300 across Indian cities — and most weather apps just show a scary red number without telling a family what to *actually* do differently today.

That's why I built **AirWise** for Hack2skill's **PromptWars Virtual Challenge 6 (Urban Air Quality Assistant)**.

### How I thought about the problem
My #1 rule from day one: **AI should explain, never invent data.**
- Live pollutant readings (PM2.5, PM10, NO₂) come from real public APIs (OpenAQ / CPCB, with labeled Open-Meteo fallback if stations are unreachable).
- If data is older than 3 hours, the UI explicitly flags it as stale.
- Impact numbers (like CO₂ saved from swapping a two-wheeler for the metro) come from deterministic Python constants with cited sources — never LLM guesswork.

### Architecture
- **Backend:** FastAPI + Python 3.12, Pydantic v2, `cachetools` TTL cache, sliding-window rate limiting, and `google-genai` (Gemini Flash) with structured JSON output + a deterministic rule-based fallback if the LLM is unavailable.
- **Frontend:** React 18 + TypeScript + Vite + Tailwind CSS v4 — featuring a 3-step guided family setup, radial AQI gauge, Routine / Indoor Air / Greener Swaps action cards, EN/HI/MR language toggle, and a grounded follow-up chat.

### How the prompts evolved
- **v1:** Basic prompt combining live readings + household profile. Sometimes produced generic advice or echoed unsafe user text in chat.
- **v2:** Enforced strict JSON schema output via `GenerateContentConfig`, added AQI-band guidance, wrapped user chat inputs in `<user_question>` delimiters to guard against prompt injection, and added explicit English / Hindi / Marathi language instructions.

### What I learned using AI to build this
Writing a clear spec first (`Brain.md` + PRD + TRD) made AI pair-programming 10x more reliable — every service stayed modular, typed (`mypy` strict + TypeScript strict), and tested (50 backend tests + frontend Vitest suite).

Would love your feedback! What's one daily habit you'd want an air-quality assistant to help your family with?

#PromptWars #GenAI #Gemini #FastAPI #React #AirQuality #BuildInPublic
