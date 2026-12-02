# ShiftFlow – CLAUDE.md

## Project context
ShiftFlow is a small browser-based demo for scheduling cleaning appointments and handling unexpected employee absences. A polished, reliable MVP beats extra features; the time budget is about 10 hours in total.

- Keep the employer anonymous in all files, docs, commits and UI. No real branding; do not imply an official product.
- Fictional demo data only. No real personal data, credentials or secrets.
- User-facing text: Finnish. Source code, identifiers, comments, technical docs: English.

## Tech stack
React, TypeScript (strict), Vite, custom lightweight CSS-grid calendar (FullCalendar's employee-grouped view is premium), plain CSS, localStorage (key `shiftflow-demo:v1`), Vitest, ESLint, GitHub Actions, GitHub Pages. No backend, paid dependencies or external services.

Deployment: project site at `https://puranenjenny.dev/shiftflow-demo/` (Vite `base: '/shiftflow-demo/'` for production builds). Independent of the portfolio repo; never touch its DNS or domain settings. Deploy only from `main` after approval.

## Application requirements
Two views, switched with a role switcher (no authentication), sharing one state persisted to localStorage, with a reset-demo function.

Supervisor: daily (employee-grouped) and weekly calendar, date/week navigation with "today", employee filter, appointment details, create appointment with overlap prevention, mark employee unavailable, see affected appointments, automatic substitute search with reasons for unavailable employees, send simulated replacement requests, track request status, handle no-substitute cases.

Employee: choose a fictional employee, personal daily/weekly calendar, appointment details, receive simulated requests, pending/accepted/declined clearly distinguished, accept/decline with availability revalidation, schedule updates on acceptance.

Messaging goes through a `MessagingService` abstraction. Messages and employee responses are simulated within a single browser (shared localStorage); there is no real delivery.

## Business rules (final)
1. Intervals are half-open. An employee is available for an appointment when it lies inside working hours and avoids the employee's absences and other appointments, and when required travel time between same-day neighbouring appointments is satisfied (rules 3–4). The minimum appointment length is 30 minutes. All checks live in `src/domain/availability.ts` (single source of truth, reused for matching and acceptance). Break reminders are non-blocking (rule 4).
2. Absences (src/domain/absences.ts) are full-day, partial-day (time range applies to every day) or multi-day, with category sick (`Sairauspoissaolo`) or other (`Muu poissaolo`) and no free text. They can start today or later (employees cannot report an absence starting today, because sudden absences are reported to the supervisor by phone; the rule lives in `validateAbsence` and the reducer, so supervisors can still register same-day absences), saving always goes through a confirmation dialog (employee, category, dates, full/partial day, affected appointment count, note that substitute arrangements start automatically; the absence is revalidated on confirm), cannot be edited, and are removed after confirmation. Overlapping absences of the same employee are rejected (not merged). Both roles register absences with the shared AbsenceForm; employees see and register only their own. Registering an absence flags every active appointment that overlaps it, even partially, as 
eeds-substitute; removing one re-evaluates all remaining absences (syncAppointmentStatuses) before restoring scheduled. eplacement-requested and cancelled appointments are never changed by this.
3. Travel buffer (all customers in Helsinki, each with a `district`): same location 0 min, same district 15 min, different districts 30 min. Applied only between appointments on the same day, never before the first or after the last one. Configurable (`src/domain/travelRules.ts`), pure, tested, used in creation and substitute matching. Unavailability reasons explain insufficient travel time. These are simplified demo assumptions, not real travel estimates; no maps or routing APIs.
4. Breaks are advisory, never blocking, and there is no fixed or recommended lunch period (no `breakWindow`). Required travel must fit into one continuous free stretch between the two appointments that does not overlap an absence. `checkBreakWarnings` (`src/domain/breakWarnings.ts`, config in `breakRules.ts`: 4 h max continuous work, 30 min break; configurable demo rules, not legal requirements) returns one non-blocking `long-continuous-work` warning when the planned chain of work exceeds 4 h (exactly 4 h is fine). The chain starts at the first active appointment of the day, not at the shift start. Travel counts as work and never as break; a gap with less than 30 free minutes (gap minus travel) does not reset the counter. Cancelled appointments and the edited original are ignored. Finnish message: "Taukomuistutus: Suunniteltu työjakso on 4 h 30 min ilman riittävää taukoa. Huolehdi vähintään 30 minuutin tauosta." Phase 3 substitute matching must reuse `checkBreakWarnings` and show its warnings.
5. Substitutes (src/domain/substitutes.ts) are computed live from current data, never stored, using checkEmployeeAvailability and checkBreakWarnings. All suitable candidates are shown, ranked by relative daily workload, relative weekly workload (scheduled active minutes / available working minutes, whole percent, working minutes minus absences, cancelled excluded), required travel to neighbouring appointments, then name. Results form three groups: Sopivat sijaiset (candidates, labelled Käytettävissä), Vapaapäivä (scheduled day off; never auto-suggested, shown only as manual alternatives) and Ei käytettävissä (with reasons; an employee with both a day off and an absence is here). Empty groups are hidden. Fictional non-dialable placeholder phone numbers (040 XXX 000N) are shown in the supervisor view only; Customers also have fictional placeholder phone (09 XXX 010N) and example.com email, shown to the supervisor only in the substitute panel and appointment details; no calling or emailing. The substitute search updates automatically whenever appointments or absences change, so no manual re-run is needed. Calendars list absences compactly (`Poissa:` with one row per employee, short codes (S) sick / (M) other, time range for partial-day absences) with a shared legend in the supervisor view (the employee's own calendar shows full category names and no legend); full category names stay in accessible text and detail views. Requests and responses are described in rule 6 and Phase 4. Known limitation / future improvement: working hours are weekly patterns only; date-specific working-hour editing is not implemented (absences act as one-off exceptions).
6. Replacement requests are broadcast to all eligible employees at once. The first valid acceptance wins after revalidating employee availability and appointment status; the appointment is reassigned, all other pending requests for it become `filled` and those employees are informed. No duplicate assignments.
7. A decline closes only that request. If all are declined (or none are eligible), the supervisor is notified that no substitute was found.
8. The supervisor can cancel outstanding requests and retry matching when availability changes. Unfilled appointments stay clearly visible in the calendar (text/icon, not colour alone).
9. Statuses: appointment `scheduled | needs-substitute | replacement-requested | cancelled`; request `pending | accepted | declined | cancelled | filled | expired`.
10. Approved Phase 2 decisions: minimum appointment length is 30 minutes (`MIN_APPOINTMENT_MINUTES` in `src/domain/availability.ts`); travel buffers are configured only in `src/domain/travelRules.ts`; the default service name is "Siivouskäynti"; a time-range absence applies to every day of a multi-day absence; past dates are allowed when creating appointments (demo). Business thresholds must stay in these two modules, not in components.
11. Persisted state is versioned (`STORAGE_VERSION` in `src/state/storage.ts`). Bump it whenever the persisted shape or seed rules change; older saves are replaced by fresh demo data with a Finnish notice.

## Development principles
- Simple, maintainable architecture: business logic (`src/domain`, pure functions), state (`src/state`), services (`src/services`), UI (`src/components`, `src/views`).
- Strict TypeScript, no `any`, no overengineering.
- Accessibility from the start: semantic HTML, labels, keyboard navigation, focus management, contrast, never colour alone.
- Write tests for critical rules as they are implemented (conflicts, availability, absences, matching, request transitions), including edge and failure cases.
- Run lint, tests and build after each phase; never claim a check passed unless it was run.
- Document assumptions and limitations honestly.

## Git workflow
GitHub Flow with short-lived feature branches; never work on `main`. English, descriptive commit messages. Do not commit, push, merge, open PRs or deploy without explicit approval. No destructive Git commands without approval.

## Phases
1. Setup, architecture, data models, seed data, layout (done).
2. Supervisor calendar and appointment creation with conflict validation (done).
   - Decisions: agenda-style layout (chronological cards, no time grid), inline responsive creation panel, weekly view is the default, employee view reuses the calendar read-only.
   - Seed data: no appointment is absence-affected in the seed; absences are registered in Phase 3.
2.1. Appointment management and calendar usability (implemented, awaiting review).
   - Edit (customer, date, time, employee; same ID; excluded from its own checks) and cancel (status `cancelled`, confirmation dialog with customer, date and time). Cancelled appointments stay visible, muted with "Peruttu", cannot be edited or cancelled again (the supervisor can permanently remove one with "Poista kalenterista" after confirmation; no archive or restore), and are ignored by availability and travel checks (`activeAppointmentsOf`). There is no separate workload calculation.
   - Day-off and full-day-absence messages suppress irrelevant break/overlap/travel reasons in the UI only (`relevantReasons`); domain validation still reports everything.
   - Seed schedules: at most five working days per employee, Saturday and Sunday shifts and appointments; Wednesday substitute scenarios preserved. Storage version 3 (version 4 from Phase 3).
   - Visual design: palette in CSS custom properties; today = tinted heading with subtle "Tänään" text, selected day = light background and border, selected appointment = purple outline, keyboard focus = orange outline.
3. Absence handling and substitute matching (implemented, awaiting review).
   - Shared absence form and list for both roles, supervisor substitute panel, storage version 6 (employee and customer placeholder contacts added; absence category replaces free-text eason). Wednesday scenarios verified by tests (Aino absent: Mika and Joonas for 08:00–10:00, none for 13:00–15:00).
   - Limitation: absence start dates are checked against the browser's current date; no reassignment yet.
   - Follow-up: extend load-time validation if the persisted state grows (e.g. requests).
4. Simulated substitute requests and employee responses (implemented, awaiting review). Storage version 7.
   - Registering an absence (either role) automatically creates one pending request per eligible candidate, only for appointments that newly need a substitute. Reloading or switching roles never creates requests; the simulated messaging service (in-memory, behind `MessagingService`) only sends ids that are new after load.
   - A replacement case is the set of requests sharing a `caseId`. A case is closed by an acceptance or a close reason (`substitute-confirmed`, `supervisor-cancelled`, `appointment-changed`, `appointment-cancelled`, `absence-removed`); `unavailable` only expires the single request.
   - Accept revalidates request status, case, appointment status/employee and availability (break reminders stay non-blocking). Reassignment and filling competitors happen in one reducer action; first accepted action wins. Declined requests can be reconsidered ("Hyväksy sittenkin") while the case is open. The employee request panel shows customer, district, date, times, duration, service, notes, travel time and break reminders (no customer contacts). Appointment forms list available employees first, then unavailable ones (selection preserved). Employees cannot undo a confirmed assignment, and removing an absence never undoes one.
   - Supervisor: cards show pending / unresolved / resolved, per-request status, confirmed substitute, "Peruuta sijaispyynnöt" and "Lähetä pyynnöt uudelleen" (only with no pending requests and a non-declined candidate; retry on an open case skips decliners, a new case after cancellation resets them).
   - Limitation: single-browser simulation with localStorage; no real multi-user concurrency guarantees. "First wins" means first processed by the reducer. No expiry timers, notification inbox or decline reasons.
4b. UI and usability improvements (implemented, awaiting review). Storage version 8 (customers renamed: Hammaslääkäriasema Hymykaari, Asianajotoimisto Lakipolku).
   - Calendar cards hide the original employee while an appointment is `needs-substitute` or `replacement-requested`; details and the supervisor panel keep it, and the confirmed substitute is shown normally.
   - Toolbar (both roles): row 1 view toggle on the left (plus employee filter on the far right for supervisors, with a visually hidden label), row 2 compact "← Edellinen", "Tänään", "Seuraava →" group with 8px gaps and descriptive aria-labels (day vs week).
   - Employee view: employee select above the heading "Työntekijän näkymä – {name}"; two columns (requests | one collapsible "Poissaolot (N)" panel, collapsed by default, containing the absence form, a divider and the employee's own absences) above the full-width calendar, stacked on small screens.
   - Capitalized Finnish weekday names; shared `AppointmentWhen` renders the whole line bold: `**Ke 2.12.2026 klo 08:00–10:00**`.
   - `TimeSelect` (hour 00–23, minute 00/15/30/45 plus any other existing value) replaces `type="time"` in appointment and absence forms.
   - Appointment forms rank available employees with `rankAvailableEmployees` (same ranking as substitute matching: daily load, weekly load, travel, name) and show `Päivän varausaste X % · Viikon varausaste Y %` before the proposed appointment is added (edited and cancelled appointments excluded). Labels: "Käytettävissä" / "Ei käytettävissä". In edit mode the selection is never changed automatically. In create mode (5b) the best-ranked available employee is selected automatically.
4c. Lifecycle and footer fixes (implemented, awaiting review). A declined request whose case was closed without a substitute is displayed as cancelled (`displayStatus`) and cannot be reconsidered (the button is hidden unless `canReconsider`); the employee history shows one card per employee and appointment (`latestRequestPerAppointment`), while all requests stay in storage. Calendar cards wrap long words. The supervisor substitute card lists each employee once: candidates carry their latest request status, and day-off/unavailable employees (including requested ones who became unavailable) show it in their collapsible groups; cancel/resend controls sit below the candidate list. A shared footer shows `v` + the `package.json` version (Vite `define` `__APP_VERSION__`), independent of `STORAGE_VERSION`.
5. Testing, review, accessibility, documentation, deployment (implemented, awaiting review). Storage version 8.
5b. Weekday-robust demo (implemented, awaiting review). Storage version 9. Seed data covers the current and the next week (ids suffixed `-w2` in week two, including `abs-sari-wed-w2`); demos use next week's Wednesday. Create-appointment form: keeps the chosen employee while available, otherwise selects the top-ranked available one with a notice, and clears the selection and disables submit when nobody is available (unavailable employees and reasons stay visible).
   - Done: browser QA of the production build (full substitute workflow, no-substitute and retry, reconsider after decline, create/edit, employee absence panel, reload, reset, 360/768 px widths, no console errors); fixed stale request feedback after switching employee (RequestList keyed by employee); inline favicon; `npm run typecheck`; `.github/workflows/ci.yml` (typecheck, lint, test, build on PRs and pushes to main, Node 24) and `deploy.yml` (Pages from main, Node 24); README rewritten.
   - CI must use Node 22.12+ or 24 (see `engines` in package.json).
   - Still manual: the `/shiftflow-demo/` base path on GitHub Pages after the first deployment (verified locally with `npm run preview`); repository setting Pages → Source: GitHub Actions; full manual Tab-through of every view including visible focus indicators (TimeSelect and reset dialog were checked).
   - Former demo caveat (Wednesday scenarios only registrable Monday–Wednesday) is resolved by the second-week seed (5b).
5c. Finnish demonstration guide (implemented, awaiting review). `DEMO.md` (Finnish, linked from the top of README.md and from the shared footer as "Demo-ohjeet", pointing to the GitHub blob URL because Pages serves only `dist`) documents a 3–5 minute main workflow plus independent scenarios. Every scenario was verified in the production build; seed data was reviewed and left unchanged. If the seed or UI labels change, re-verify and update DEMO.md.

## Backlog (future enhancements, not scheduled)
- Suggest the next suitable appointment time based on the requested duration and all availability rules.
- Selectable alternative time slots that update the appointment form.
- Automatic flexible break planning (movable breaks, suggested break times, rejecting schedules that cannot satisfy the break policy). Replaced for the MVP by the non-blocking continuous-work reminder.
- Done in Phase 2.1: varied schedules with weekend shifts, prioritized availability messages, appointment editing and cancellation, non-blocking break reminders.

Work incrementally; do not start a phase without approval.

## Demo data lifecycle
Demo data is generated relative to the current local calendar week (Mon–Sun) and the following week, and stored with its `weekStart`. Same week: user changes are kept. New week or unreadable storage: fresh data is generated and the user is informed with a dismissible notice. "Palauta alkutilaan" always regenerates data for the current week.

## Commands
`npm install`, `npm run dev`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
