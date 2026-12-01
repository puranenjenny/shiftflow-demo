import { CalendarPanel } from '../components/calendar/CalendarPanel'

export function SupervisorView() {
  return (
    <section aria-labelledby="supervisor-heading">
      <h2 id="supervisor-heading">Esihenkilön näkymä</h2>
      <CalendarPanel allowCreate />
    </section>
  )
}
