import { useState } from 'react'
import { findAffectedAppointments } from '../../domain/absences'
import { toIsoDate } from '../../domain/dates'
import type { EmployeeAbsence } from '../../domain/types'
import { useApp } from '../../state/AppContext'
import { ConfirmDialog } from '../ConfirmDialog'
import { ABSENCE_LABEL, absenceLabel } from '../calendar/messages'

interface Props {
  /** Employee view: list only this employee's absences. Supervisor view: omit. */
  employeeId?: string
  /** Render inside another panel without own panel chrome. */
  embedded?: boolean
}

export function AbsenceList({ employeeId, embedded = false }: Props) {
  const Wrapper = embedded ? 'div' : 'section'
  const { state, dispatch } = useApp()
  const { data } = state
  const [removing, setRemoving] = useState<EmployeeAbsence | null>(null)
  const today = toIsoDate(new Date())
  const headingId = `absence-list-heading-${employeeId ? 'employee' : 'supervisor'}`
  const absences = data.absences
    .filter((a) => !employeeId || a.employeeId === employeeId)
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id))
  const nameOf = (id: string) => data.employees.find((e) => e.id === id)?.name ?? 'Tuntematon'

  const list =
    absences.length === 0 ? (
      <p className="hint">Ei poissaoloja.</p>
    ) : (
      <ul className="absence-list">
        {absences.map((a) => {
          const affected = findAffectedAppointments(data.appointments, a).length
          return (
            <li key={a.id}>
              <div>
                {!employeeId && <strong>{nameOf(a.employeeId)}: </strong>}
                {absenceLabel(a.startDate, a.endDate, a.timeRange)}
                {!a.timeRange && ' (koko päivä)'} · {ABSENCE_LABEL[a.category]}
                {a.endDate < today && ' · Mennyt'}
                <br />
                <span className="hint">{affected === 0 ? 'Ei vaikutusta käynteihin' : `Vaikuttaa ${affected} käyntiin`}</span>
              </div>
              <button type="button" className="btn" onClick={() => setRemoving(a)}>
                Poista
              </button>
            </li>
          )
        })}
      </ul>
    )

  return (
    <Wrapper className={embedded ? undefined : 'panel'} aria-labelledby={embedded ? undefined : headingId}>
      {embedded ? (
        <>
          <h4 id={headingId}>Omat poissaolot</h4>
          {list}
        </>
      ) : (
        <>
          <h3 id={headingId}>Poissaolot</h3>
          {list}
        </>
      )}
      <ConfirmDialog
        open={removing !== null}
        title="Poistetaanko poissaolo?"
        description="Poissaolon poistaminen päivittää siihen liittyvien käyntien tilat. Käynnit, joihin vaikuttaa jokin toinen poissaolo, pysyvät sijaisen tarpeessa."
        details={
          removing
            ? [
                { label: 'Työntekijä', value: nameOf(removing.employeeId) },
                {
                  label: 'Aika',
                  value: absenceLabel(removing.startDate, removing.endDate, removing.timeRange),
                },
                { label: 'Syy', value: ABSENCE_LABEL[removing.category] },
              ]
            : undefined
        }
        confirmLabel="Poista poissaolo"
        cancelLabel="Takaisin"
        onConfirm={() => {
          if (removing) dispatch({ type: 'remove-absence', absenceId: removing.id })
          setRemoving(null)
        }}
        onCancel={() => setRemoving(null)}
      />
    </Wrapper>
  )
}
