# UI/UX DESIGN FEEL: AirWise

**Related:** PRD.md, APP_FLOW.md

---

## 1. Design Feel
**Calm, clear, trustworthy.** The user is worried about air they can't see, so the interface should feel like clean air: light, spacious, and reassuring, while color makes the danger level obvious at a glance. Not alarmist, not clinical.

Keywords: clean, airy, friendly, honest, family-safe.

## 2. Principles
1. **Answer first.** The most important thing today is visible without scrolling.
2. **Color carries meaning, but never alone.** Always pair color with a label and icon (accessibility).
3. **Explain, don't lecture.** Short actions, a one-line "why", a one-line "impact".
4. **Show your sources.** Station, source name, and timestamp are always visible.
5. **Mobile first.** Most users will open this on a phone.

## 3. Color System
### AQI category colors (use with text labels)
| Category | Color | Hex |
|---|---|---|
| Good | Green | #2E9E5B |
| Satisfactory | Light green | #8BC34A |
| Moderate | Yellow | #F2C230 |
| Poor | Orange | #F28C28 |
| Very Poor | Red | #E04B3A |
| Severe | Deep maroon | #8E1B2E |

### UI palette
| Role | Light mode | Dark mode |
|---|---|---|
| Background | #F7FAFC | #0F172A |
| Surface (cards) | #FFFFFF | #1E293B |
| Primary (actions) | #0E7C86 | #2DD4BF |
| Text primary | #0F172A | #F1F5F9 |
| Text secondary | #475569 | #94A3B8 |
| Border | #E2E8F0 | #334155 |

Check all text/background pairs for WCAG AA (4.5:1). Yellow needs dark text.

## 4. Typography
- Font: **Inter** (fallback: system-ui, sans-serif). For Hindi/Marathi, use **Noto Sans Devanagari**.
- Sizes: Hero AQI 56px bold, section heading 20px semibold, body 16px, caption 13px
- Line height 1.5 for body text

## 5. Layout
- Mobile: single column, max width 100%, 16px side padding
- Desktop: centered container, max width ~960px; air card on top, plan cards in a 3-column grid, chat below or in a side panel
- Spacing scale: 4, 8, 12, 16, 24, 32
- Corner radius: 16px cards, 999px chips/buttons

## 6. Key Components
### Air Card
- Large AQI number inside a colored ring
- Category label (e.g., "Poor"), dominant pollutant, station and distance
- Footer: "Source: OpenAQ | Updated 12 min ago"
- Stale state: yellow strip on top

### Plan Section Card
- Icon + title (Routine / Indoor Air / Greener Swaps)
- Each suggestion: **Action** (bold), *Why* (secondary text), **Impact badge** (small pill, e.g., "Est. lower exposure")
- Expandable "How we estimated this" for impact details

### Impact Badge
Small pill with a leaf or lungs icon and a short estimate. Always says "estimate".

### Onboarding Form
- Stepper of 3 short steps (Location, Household, Lifestyle) so it feels quick
- Large tap targets (min 44px), icon chips for household members
- "Use my location" button prominent

### Chat
- Rounded input at the bottom of the dashboard
- Suggested question chips above the input
- Assistant messages on the left, with a small "based on today's readings" note

### State Banners
Info (blue), Warning (yellow), Error (red). Each has an icon, one sentence, and an action button where useful.

## 7. Motion
- Subtle: fade and slide-up on card load (200-300 ms)
- AQI ring animates once on first load
- Respect `prefers-reduced-motion`

## 8. Accessibility Checklist
- Semantic HTML, one `h1`, logical heading order
- ARIA labels on icon buttons and the AQI ring (e.g., "Air quality index 182, Very Poor")
- Full keyboard navigation with visible focus rings
- Color never the only indicator
- Screen reader announcements for loading and error states (`aria-live`)
- Touch targets at least 44x44 px

## 9. Tone of Voice (UI copy)
- Friendly and direct: "Today's air is poor. Here's how to protect your family."
- Avoid fear language and medical claims
- Sensitive groups get a gentle line: "If anyone has asthma, keep medication handy and check with your doctor."

## 10. Empty and Error Copy Examples
- No station: "We couldn't find a monitoring station close to you. Try a nearby city."
- Stale: "This reading is from 4 hours ago. Conditions may have changed."
- AI unavailable: "Showing a basic plan while our assistant is unavailable."
