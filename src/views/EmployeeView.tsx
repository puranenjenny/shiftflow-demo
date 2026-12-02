import { useState } from 'react'
import { AbsenceForm } from '../components/absences/AbsenceForm'
import { AbsenceList } from '../components/absences/AbsenceList'
import { RequestList } from '../components/absences/RequestList'
import { CalendarPanel } from '../components/calendar/CalendarPanel'
import { useApp } from '../state/AppContext'

export function EmployeeView() {
  const { state, dispatch } = useApp()
  const { employees } = state.data
  const selectedName = employees.find((e) => e.id === state.selectedEmployeeId)?.name
  const absenceCount = state.data.absences.filter((a) => a.employeeId === state.selectedEmployeeId).length
  const [absencesOpen, setAbsencesOpen] = useState(false)

  return (
    <section aria-labelledby="employee-heading">
      <div className="field">
        <label htmlFor="employee-select">Työntekijä</label>
        <select
          id="employee-select"
          value={state.selectedEmployeeId}
          onChange={(e) => dispatch({ type: 'select-employee', employeeId: e.target.value })}
        >
          {employees.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
      </div>
      <h2 id="employee-heading">Työntekijän näkymä{selectedName && ` – ${selectedName}`}</h2>
      <div className="employee-top">
        <div className="employee-top-column">
          <RequestList key={state.selectedEmployeeId} employeeId={state.selectedEmployeeId} />
        </div>
        <div className="employee-top-column">
          <section className="panel">
            <details
              className="employee-absences"
              open={absencesOpen}
              onToggle={(e) => setAbsencesOpen(e.currentTarget.open)}
            >
              <summary>
                <h3>Poissaolot ({absenceCount})</h3>
              </summary>
              <AbsenceForm key={state.selectedEmployeeId} audience="employee" lockedEmployeeId={state.selectedEmployeeId} embedded />
              <hr className="employee-absences-divider" />
              <AbsenceList employeeId={state.selectedEmployeeId} embedded />
            </details>
          </section>
        </div>
      </div>
      <CalendarPanel key={state.selectedEmployeeId} fixedEmployeeId={state.selectedEmployeeId} />
    </section>
  )
}
