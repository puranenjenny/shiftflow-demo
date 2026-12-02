# ShiftFlow

A browser-based demo for scheduling cleaning appointments and handling unexpected employee absences with automated substitute search and simulated replacement requests.

The interface is in Finnish; code and technical documentation are in English. All data is fictional, and this is a demo, not an official product. See [CLAUDE.md](CLAUDE.md) for the full requirements and business rules.

Intended production URL: https://puranenjenny.dev/shiftflow-demo/ (available once the deployment workflow has run on `main`).

> **Finnish-speaking evaluators:** a step-by-step demonstration guide (3–5 minute main workflow plus independent scenarios) is available in **[DEMO.md](DEMO.md)**.

## The problem
When a cleaner is unexpectedly absent, a supervisor has to find out which appointments are affected, who can take them (working hours, other appointments, travel time between customers, workload), contact people one by one and keep track of the answers. ShiftFlow automates the search and the request handling so that the supervisor mostly supervises the result and handles exceptions.

## Workflow and automation
1. **Absence is registered** (supervisor for anyone, employee for themselves; confirmed in a dialog that shows how many appointments are affected). Overlapping appointments are flagged as needing a substitute.
2. **Substitutes are computed live** from current data (never stored): suitable employees ranked by daily and weekly workload, travel time and name; employees on a day off (manual alternatives only); unavailable employees with reasons.
3. **Requests are created automatically** and broadcast to all eligible employees (simulated messaging behind a `MessagingService` interface).
4. **Employees answer** in their own view: accept or decline (declined requests can be reconsidered while the case is open). Acceptance revalidates availability.
5. **First valid acceptance wins**: the appointment is reassigned, competing requests become "filled" and the calendars update in both views.
6. **Exceptions**: if nobody is eligible or everyone declines, the supervisor sees the unfilled appointment with reasons and customer contact details. Requests can be cancelled and re-sent when availability changes (for example after an appointment is moved or cancelled).

Other features: weekly and daily calendar, employee filter, appointment create/edit/cancel with conflict, travel-buffer and break-reminder checks, shared state in localStorage, reset to demo data.

## Architecture and key decisions
```
src/
  domain/      pure business logic: availability, travel and break rules, absences,
               substitute ranking, request transitions, seed data
  state/       reducer-based app state and versioned localStorage persistence
  services/    MessagingService abstraction (in-memory simulation)
  components/  shared UI (calendar, forms, dialogs, absence and request panels)
  views/       supervisor and employee views
```
- One source of truth for availability (`src/domain/availability.ts`), reused for appointment creation, substitute matching and request acceptance.
- Business thresholds live in `travelRules.ts`, `breakRules.ts` and `availability.ts`, not in components.
- Substitute results are derived, not stored, so they always match the current appointments and absences.
- Reassignment and filling competing requests happen in one reducer action, so duplicate assignment is not possible.
- Custom lightweight CSS calendar (agenda-style cards) instead of a calendar library; plain CSS; React is the only runtime dependency.
- Accessibility: semantic HTML, labelled controls, native `<dialog>` with focus return, status shown with text and icons and not by colour alone.

Stack: React, TypeScript (strict), Vite, plain CSS, Vitest, ESLint. No backend.

## Local development
Requires Node.js 22.12+ or 24+ (see `engines` in `package.json`).

```bash
npm install
npm run dev        # development server
npm run typecheck  # TypeScript
npm run lint       # ESLint
npm test           # Vitest
npm run build      # type-check and production build (base /shiftflow-demo/)
npm run preview    # serve the production build at http://localhost:4173/shiftflow-demo/
```

## Testing and verification
Automated: `npm run typecheck`, `npm run lint`, `npm test` (148 tests covering availability, travel and break rules, absences, substitute matching, request transitions, the state reducer, seed data and text encoding) and `npm run build` all pass locally. GitHub Actions (`.github/workflows/ci.yml`) runs the same checks on pull requests and pushes to `main`; it has not been run on GitHub yet.

Manual browser check of the production build (Chrome driven by an ad-hoc Playwright script that is not part of the repository):
- Full workflow: absence registration, automatic requests, decline, another employee's acceptance, reassignment, calendar updates in both roles.
- Exceptions: no-substitute case, candidates appearing live after an availability change, retry, "Hyväksy sittenkin" after a decline (only while the case is open; after "Peruuta sijaispyynnöt" the request shows as cancelled and the button is hidden).
- Forms: create appointment (including overlap rejection) and edit appointment; employee absence panel staying open through the confirmation dialog; same-day absence blocked for employees.
- Keyboard: hour/minute selects, reset dialog (Escape, focus return, confirm).
- Persistence after reload, reset to a clean state, no horizontal overflow at 360 and 768 px width, no console errors, no corrupted characters.

One defect was found and fixed: request feedback shown for one employee remained visible after switching to another employee. A missing favicon request (404) was also removed.

Not covered: browsers other than Chrome, screen-reader testing, full manual Tab-through of every view, and DOM-level component tests.

## Demonstrating the workflow
Seed data covers the current week and the next week (the same weekly pattern, including Sari's sick absence on both Wednesdays). The scenario below uses **next week's Wednesday**, which is always in the future, so it works on any weekday for both roles (use "Seuraava →" in the calendar to see it). Existing absence validation is unchanged: employees cannot start an absence today or earlier.

1. **Supervisor** view: register an absence for *Aino Virtanen* on next week's Wednesday and confirm. "Sijaisten haku" shows two cases:
   - 08:00–10:00 Kalliolan Toimistotalo: Mika and Joonas are suitable and receive requests.
   - 13:00–15:00 Kuntosali Voimapiste: no suitable substitute (exception scenario with reasons).
2. Switch to **Työntekijä** → *Mika Korhonen* and decline. Switch to *Joonas Mäkelä* and accept. The appointment moves to Joonas in both views and Mika's request is closed.
3. Back in the supervisor view: cancel Joonas's 12:30–16:00 appointment (Päiväkoti Satumetsä). The Vuosaari case now lists Joonas as a candidate; use "Lähetä pyynnöt uudelleen" and answer as Joonas.
4. In the new-appointment form the best-ranked available employee is selected automatically and re-selected (with a notice) if the chosen one becomes unavailable after changing customer, date or time; with nobody available, submission is disabled. The edit form keeps the current employee until you change it.
5. Also try: creating an overlapping appointment, registering an absence as an employee (earliest start tomorrow), and "Palauta alkutilaan".

## Deployment
`.github/workflows/deploy.yml` builds and publishes `dist/` to GitHub Pages from `main` (project site, Vite base `/shiftflow-demo/`). Required repository setting: Settings → Pages → Source: GitHub Actions. Pages on a private repository requires a GitHub plan that supports it. The custom domain is managed outside this repository.

## Known limitations and future improvements
- Messaging and responses are simulated within a single browser (shared localStorage); there are no real multi-user concurrency guarantees ("first wins" means first processed by the reducer). No expiry timers, notification inbox or decline reasons.
- The same-day absence rule uses the browser's current date.
- Working hours are weekly patterns; date-specific working hours cannot be edited (absences act as one-off exceptions).
- Travel buffers (same location 0, same district 15, different district 30 minutes) and break rules (4 h continuous work, 30 min break) are simplified demo assumptions, not real travel estimates or legal requirements.
- No authentication; the role switcher is for demonstration only.
- Minor findings from the final code review, intentionally left as is: the reducer reads the clock directly when editing or cancelling an appointment; requests of a permanently removed cancelled appointment stay hidden in storage; the absence form keeps the date from when it was opened if the tab stays open past midnight; the request heading is a live region that re-announces on count changes.
- Local storage validation is structural (types, enums, dates), not a full consistency check; invalid saves are replaced with fresh demo data.
- Ideas: suggest the next suitable time slot, selectable alternative slots, flexible break planning, DOM component tests, real messaging integration.
