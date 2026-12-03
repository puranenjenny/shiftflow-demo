# ShiftFlow

A browser-based demo for scheduling cleaning appointments and handling unexpected employee absences through automated substitute matching and simulated replacement requests.

**Live demo:** [puranenjenny.dev/shiftflow-demo](https://puranenjenny.dev/shiftflow-demo/)  
**Version:** v0.1.0

The interface is in Finnish, while the source code and technical documentation are in English. All data is fictional. No login is required.

> **Demo guide (Finnish):** [DEMO.md](DEMO.md) provides a step-by-step walkthrough of the main workflow and additional scenarios.

## The problem

When a cleaner is unexpectedly absent, a supervisor needs to identify affected appointments, find available substitutes, contact employees and keep track of their responses.

ShiftFlow automates substitute matching and request handling, allowing supervisors to focus on monitoring the results and resolving exceptions.

## Workflow and automation

1. **Absence registration:** Supervisors can register absences for any employee, while employees can register their own. A confirmation dialog shows the number of affected appointments.
2. **Automatic substitute matching:** Eligible employees are ranked by daily and weekly workload and required travel time. Employees on a day off are shown as manual alternatives, and unavailable employees are listed with reasons.
3. **Automated replacement requests:** Requests are sent to all eligible employees through a simulated messaging service.
4. **Employee responses:** Employees can accept or decline requests in their own view. Availability is revalidated upon acceptance. Declined requests can be reconsidered while the case remains open.
5. **Automatic reassignment:** The first valid acceptance reassigns the appointment, closes competing requests and updates both calendars.
6. **Exception handling:** If no suitable substitute is found or everyone declines, the supervisor can review the reasons and retry the requests when availability changes.

### Additional features

- Daily and weekly calendars with employee filtering
- Appointment creation, editing, cancellation and removal of cancelled appointments
- Overlap prevention and travel-time validation
- Non-blocking break reminders
- Automatic selection of the best-ranked available employee when creating an appointment
- Persistent browser storage and demo data reset

## Technology stack

React, TypeScript (strict mode), Vite, CSS, Vitest, ESLint, GitHub Actions and GitHub Pages.

The application runs entirely in the browser without a backend. React and React DOM are its only runtime dependencies.

## Architecture and key decisions

```text
src/
  domain/      Business logic, availability, travel and break rules,
               absences, substitute ranking, request transitions and seed data
  state/       Reducer-based application state and versioned persistence
  services/    MessagingService abstraction
  components/  Shared UI components, calendars, forms and dialogs
  views/       Supervisor and employee views
```

- Business logic is separated from the UI to improve maintainability and testability.
- Availability validation has a single source of truth in `src/domain/availability.ts`, reused for appointment creation, substitute matching and request acceptance.
- Business rules and thresholds are defined in dedicated domain modules rather than UI components.
- Substitute matching results are derived from current data rather than stored separately.
- Reassignment and closing competing requests are handled in one reducer action, preventing duplicate assignments within the single-browser simulation.
- Persisted state is versioned and structurally validated. Invalid or outdated data is replaced with fresh demo data.
- The messaging abstraction allows future integration with external messaging services.
- A lightweight custom CSS calendar avoids unnecessary dependencies.
- Accessibility is supported through semantic HTML, labelled controls, keyboard navigation, focus management and status indicators that do not rely on colour alone.

## Local development

Requires Node.js 22.12+ or 24+ (see `engines` in `package.json`).

```bash
npm install
npm run dev
```

### Development and quality checks

```bash
npm run typecheck  # TypeScript type checking
npm run lint       # ESLint
npm test           # Vitest
npm run build      # Production build
npm run preview    # Preview the production build
```

Production preview: http://localhost:4173/shiftflow-demo/

## Testing and verification

Results from the v0.1.0 release review:

- All 148 automated Vitest tests passed.
- Type checking, linting and the production build passed.
- Production dependency audit (`npm audit --omit=dev`) reported zero known vulnerabilities at the time of review.
- GitHub Actions CI and GitHub Pages deployment completed successfully.

Automated tests cover availability, travel and break rules, absence handling, substitute matching, request transitions, state management, seed data and selected UI components.

### Lighthouse results

Measured on the deployed application:

| Category | Desktop | Mobile |
| --- | ---: | ---: |
| Performance | 100 | 100 |
| Accessibility | 100 | 100 |
| Best Practices | 100 | 100 |
| SEO | 100 | 100 |

### Manual testing

The production build was tested in Chrome, covering the documented demo scenarios, exception handling, form validation, keyboard interactions, responsive layouts, persistence and reset functionality.

Absence registration, automatic replacement requests and the documentation link were also checked on the deployed application.

Testing limitations include limited automated UI coverage, no cross-browser testing and no screen-reader testing.

## Continuous integration and deployment

The project follows GitHub Flow with feature branches, pull requests and automated quality checks.

- **CI:** `.github/workflows/ci.yml` runs type checking, linting, tests and the production build on pull requests and pushes to `main`.
- **Deployment:** `.github/workflows/deploy.yml` builds and publishes the application to GitHub Pages from `main`.

The production Vite base path is `/shiftflow-demo/`.

GitHub Pages requires the repository setting **Settings → Pages → Source: GitHub Actions**. The custom domain is configured outside this repository.

## Known limitations

- Messaging, user roles and employee responses are simulated within a single browser using localStorage.
- There is no backend, authentication or real multi-user concurrency handling.
- Working hours follow weekly patterns rather than date-specific schedules.
- Same-day absence validation uses the browser's current date.
- Travel buffers and break rules are simplified demo assumptions, not actual travel estimates or legal requirements.
- Replacement requests do not expire automatically.
- Persisted data validation is structural rather than a full consistency check.

Additional technical limitations are documented in [CLAUDE.md](CLAUDE.md#known-limitations).

## Future improvements

- Backend, database, authentication and role-based access control
- Integration with workforce management and messaging systems
- Realistic travel-time estimation using a routing API
- Automatic suggestions for suitable alternative appointment times
- Date-specific working hours and flexible break planning
- Expanded automated UI and cross-browser testing

## Development documentation

- [DEMO.md](DEMO.md) – Finnish demonstration guide
- [CLAUDE.md](CLAUDE.md) – Project instructions and detailed business rules
- [.github/agents](.github/agents/) – Custom AI agent definitions for code review, security auditing and test development
