# ShiftFlow

A browser-based demo for scheduling cleaning appointments and handling unexpected employee absences with automated substitute search and simulated replacement requests.

**Live demo:** https://puranenjenny.dev/shiftflow-demo/ · Current version: v0.1.0

The interface is in Finnish; code and technical documentation are in English. All data is fictional. This is a demo, not an official product.

> **Demo guide (Finnish):** a step-by-step demonstration guide (3–5 minute main workflow plus independent scenarios) is in **[DEMO.md](./DEMO.md)**.

## The problem
When a cleaner is unexpectedly absent, a supervisor has to find out which appointments are affected, who can take them (working hours, other appointments, travel time between customers, workload), contact people one by one and keep track of the answers. ShiftFlow automates the search and the request handling so that the supervisor mostly supervises the result and handles exceptions.

## Workflow and automation
1. **Absence is registered** (supervisor for anyone, employee for themselves) after a confirmation dialog that shows how many appointments are affected. Overlapping appointments are flagged as needing a substitute.
2. **Substitutes are computed live** from current data and never stored: suitable employees ranked by daily and weekly workload, travel time and name; employees on a day off (manual alternatives only); unavailable employees with reasons.
3. **Requests are created automatically** and broadcast to all eligible employees (simulated messaging behind a `MessagingService` interface).
4. **Employees answer** in their own view. Acceptance revalidates availability; declined requests can be reconsidered while the case is open.
5. **First valid acceptance wins**: the appointment is reassigned, competing requests become "filled" and both calendars update.
6. **Exceptions**: if nobody is eligible or everyone declines, the supervisor sees the unfilled appointment with reasons and customer contacts. Requests can be cancelled and re-sent when availability changes.

Also included: weekly and daily calendar with employee filter, appointment create/edit/cancel with overlap, travel-buffer and non-blocking break-reminder checks, automatic selection of the best-ranked available employee in the new-appointment form, shared state in localStorage and a reset-to-demo-data function.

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
- Reassignment and filling competing requests happen in one reducer action, so within the single-browser simulation a request cannot be accepted twice and no appointment is assigned twice. This is not a multi-user concurrency guarantee.
- Persisted state is versioned and structurally validated on load; invalid or outdated saves are replaced with fresh demo data and a notice.
- Custom lightweight CSS calendar (agenda-style cards) instead of a calendar library; plain CSS; React and React DOM are the only runtime dependencies.
- Accessibility: semantic HTML, labelled controls, native `<dialog>` with focus return, status shown with text and icons rather than colour alone.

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
Results from the v0.1.0 release review:
- `npm run typecheck`, `npm run lint`, `npm test` (148 tests) and `npm run build` pass.
- The tests cover availability, travel and break rules, absences, substitute matching, request transitions, the state reducer, seed data and text encoding. There are also a few component-level tests (App smoke test, appointment details).
- Lighthouse on the deployed site: Performance, Accessibility, Best Practices and SEO all scored 100 on both desktop and mobile.
- `npm audit --omit=dev` reported 0 vulnerabilities at the time of review.
- Manual browser checks of the **production build** (served locally with `npm run preview`): the full substitute workflow, the no-substitute case with retry, forms, persistence after reload, reset, narrow viewports and console errors. The scenarios in [DEMO.md](./DEMO.md) were run this way (before the guide's final wording edits).
- Checks of the **deployed site**: Lighthouse (above), the main DEMO.md workflow (absence registration and automatic requests) and the footer version and "Demo-ohjeet" link, with no console errors. The remaining DEMO.md scenarios were not repeated on the deployed site.

Not covered: browsers other than Chrome, screen-reader testing, and DOM-level tests of the interactive components (the interactive flows were checked manually).

## Continuous integration and deployment
- `.github/workflows/ci.yml` runs typecheck, lint, tests and the production build on pull requests and on pushes to `main`.
- `.github/workflows/deploy.yml` repeats these checks and publishes `dist/` to GitHub Pages from `main` (Vite base `/shiftflow-demo/`). Repository setting required: Settings → Pages → Source: GitHub Actions. The custom domain is configured outside this repository.

## Known limitations and future improvements
- Messaging and responses are simulated within a single browser (shared localStorage); there are no real multi-user concurrency guarantees ("first wins" means first processed by the reducer). There are no expiry timers, notification inbox or decline reasons.
- The same-day absence rule uses the browser's current date.
- Working hours are weekly patterns; date-specific working hours cannot be edited (absences act as one-off exceptions).
- Travel buffers (same location 0, same district 15, different district 30 minutes) and break rules (4 h continuous work, 30 min break) are simplified demo assumptions, not real travel estimates or legal requirements.
- No authentication; the role switcher is for demonstration only.
- Local storage validation is structural (types, enums, dates), not a full consistency check.
- Minor known issues are listed in [CLAUDE.md](./CLAUDE.md#known-limitations).
- Ideas: suggest the next suitable time slot, selectable alternative slots, flexible break planning, DOM component tests, real messaging integration.
