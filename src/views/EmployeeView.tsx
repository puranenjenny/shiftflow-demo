import { useApp } from '../state/AppContext'

export function EmployeeView() {
  const { state, dispatch } = useApp()
  const { employees, appointments } = state.data
  const selected = employees.find((e) => e.id === state.selectedEmployeeId)
  const ownCount = appointments.filter((a) => a.employeeId === state.selectedEmployeeId).length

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
      <p className="placeholder">
        Henkilökohtainen kalenteri ja sijaispyynnöt lisätään seuraavissa vaiheissa.
      </p>
      {selected && (
        <p>
          {selected.name}: {ownCount} siivouskäyntiä tällä viikolla.
        </p>
      )}
    </section>
  )
}
