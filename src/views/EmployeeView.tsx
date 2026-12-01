import { AbsenceForm } from '../components/absences/AbsenceForm'
import { AbsenceList } from '../components/absences/AbsenceList'
import { RequestList } from '../components/absences/RequestList'
import { CalendarPanel } from '../components/calendar/CalendarPanel'
import { useApp } from '../state/AppContext'

export function EmployeeView() {
  const { state, dispatch } = useApp()
  const { employees } = state.data

  return (
    <section aria-labelledby="employee-heading">
      <h2 id="employee-heading">Työntekijän näkymä</h2>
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
      <div className="absence-section">
        <RequestList employeeId={state.selectedEmployeeId} />
      </div>
      <CalendarPanel key={state.selectedEmployeeId} fixedEmployeeId={state.selectedEmployeeId} />
      <div className="absence-section absence-columns">
        <AbsenceForm key={state.selectedEmployeeId} audience="employee" lockedEmployeeId={state.selectedEmployeeId} />
        <AbsenceList employeeId={state.selectedEmployeeId} />
      </div>
    </section>
  )
}
