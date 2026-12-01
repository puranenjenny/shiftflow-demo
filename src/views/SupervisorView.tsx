import { useApp } from '../state/AppContext'

export function SupervisorView() {
  const { state } = useApp()
  const { employees, appointments, absences } = state.data
  return (
    <section aria-labelledby="supervisor-heading">
      <h2 id="supervisor-heading">Esihenkilön näkymä</h2>
      <p className="placeholder">
        Kalenteri, ajanvaraukset ja sijaisten haku lisätään seuraavissa vaiheissa.
      </p>
      <p>
        Demodata: {employees.length} työntekijää, {appointments.length} siivouskäyntiä,{' '}
        {absences.length} poissaolo.
      </p>
    </section>
  )
}
