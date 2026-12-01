import { AbsenceForm } from '../components/absences/AbsenceForm'
import { AbsenceList } from '../components/absences/AbsenceList'
import { SubstitutePanel } from '../components/absences/SubstitutePanel'
import { CalendarPanel } from '../components/calendar/CalendarPanel'

export function SupervisorView() {
  return (
    <section aria-labelledby="supervisor-heading">
      <h2 id="supervisor-heading">Esihenkilön näkymä</h2>
      <CalendarPanel allowCreate />
      <div className="absence-section">
        <SubstitutePanel />
        <div className="absence-columns">
          <AbsenceForm audience="supervisor" />
          <AbsenceList />
        </div>
      </div>
    </section>
  )
}
