# ShiftFlow

Cleaning workforce scheduling and automated substitute management demo.

A small browser-based demo that helps a supervisor schedule cleaning appointments and find substitutes when an employee is unexpectedly unavailable. The interface is in Finnish; code and technical documentation are in English. All data is fictional, and this is not an official commercial product.

## Status
Phases 1–4 are implemented: setup, seed data, supervisor calendar (agenda-style daily and weekly views, employee filter, appointment details), appointment creation, editing, cancellation and permanent removal of cancelled appointments with availability validation (working hours, absences, overlaps, travel buffers, plus non-blocking break reminders) and a read-only employee calendar. Phase 3 adds absence registration for both roles (full-day, partial-day and multi-day; categories sick or other; no overlaps; today or later), automatic detection of affected appointments, and ranked substitute suggestions for the supervisor (relative daily and weekly workload, travel, name; cancelled appointments excluded; break reminders shown), grouped as suitable substitutes, employees on a day off (manual alternatives only, never auto-suggested) and unavailable employees with reasons, with fictional placeholder phone numbers visible to the supervisor only, as are fictional customer contacts for manual handling when no substitute is found. Phase 4 adds simulated substitute requests sent automatically to all eligible candidates when an absence is registered, employee accept/decline (including "Hyväksy sittenkin" for declined requests while the case is open), first-valid-acceptance-wins reassignment with revalidation, supervisor monitoring, cancellation and retry. Employees cannot report same-day absences (they call their supervisor; supervisors can), and every absence is confirmed in a dialog showing the number of affected appointments before it is saved. Phase 5 polishes the UI: simplified calendar toolbar, a two-column employee view, an accessible hour/minute time selector, and appointment forms that show daily and weekly reservation rates and rank available employees. This is a single-browser localStorage simulation without real multi-user concurrency guarantees. See [CLAUDE.md](CLAUDE.md) for requirements, business rules and phases.

## Tech stack
React, TypeScript (strict), Vite, plain CSS, localStorage, Vitest, ESLint. No backend.

## Local development
Requires Node.js 22.12+ or 24+ (Vitest requires it; see `engines` in `package.json`).

```bash
npm install
npm run dev      # start dev server
npm run lint     # ESLint
npm test         # Vitest
npm run build    # type-check and production build
npm run preview  # preview the production build
```

## Project structure
```
src/
  domain/      types, date helpers, seed data (pure logic)
  state/       shared app state, reducer, localStorage persistence
  services/    messaging abstraction
  components/  shared UI components
  views/       supervisor and employee views
  styles/      CSS
```

## Demo data and persistence
Seed data is generated relative to the current week (Mon–Sun). Your changes are kept during the same week; when the app is opened in a later week, or the stored data is unreadable, fresh demo data is generated and a notice is shown. State is stored in localStorage under `shiftflow-demo:v1`; "Palauta alkutilaan" resets it (after confirmation).

## Limitations
- Messaging and employee responses are simulated within a single browser (shared localStorage); nothing is actually sent.
- Travel buffers are simplified demo assumptions based on districts, not real travel estimates.
- No authentication; the role switcher is for demonstration only.
- Working hours are fixed weekly patterns; date-specific working-hour editing is a future improvement (absences cover one-off exceptions).
- Substitute suggestions update automatically; requests are sent automatically and employees respond in the employee view.
