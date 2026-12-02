import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { checkAllEmployees, checkEmployeeAvailability } from '../../domain/availability'
import type { UnavailableReason } from '../../domain/availability'
import { rankAvailableEmployees } from '../../domain/substitutes'
import type { RankedEmployee } from '../../domain/substitutes'
import { checkBreakWarnings } from '../../domain/breakWarnings'
import { buildAppointment, nextAppointmentId } from '../../domain/appointments'
import { formatMinutes, parseTime } from '../../domain/dates'
import type { CleaningAppointment, Employee, IsoDate } from '../../domain/types'
import { useApp } from '../../state/AppContext'
import { TimeSelect } from '../TimeSelect'
import { currentFeedback, formKey } from './feedback'
import type { KeyedFeedback } from './feedback'
import { reasonMessage, relevantReasons, warningMessage } from './messages'

const NO_ERRORS: string[] = []

interface Props {
  /** Defaults taken from the calendar; changing them updates the form (create mode). */
  defaultDate: IsoDate
  defaultEmployeeId: string | null
  /** Appointment being edited; omit to create a new one. Remount with a new `key` when it changes. */
  editing?: CleaningAppointment
  onCreated: (appointmentId: string, date: IsoDate) => void
  onSaved: (appointmentId: string, date: IsoDate) => void
  onCancelEdit: () => void
  /** Called when the user changes any form value, so the parent can clear outdated feedback. */
  onInputChange: () => void
}

export function AppointmentForm({ defaultDate, defaultEmployeeId, editing, onCreated, onSaved, onCancelEdit, onInputChange }: Props) {
  const { state, dispatch } = useApp()
  const { data } = state
  const [customerId, setCustomerId] = useState(editing?.customerId ?? '')
  const [date, setDate] = useState(editing?.date ?? defaultDate)
  const [start, setStart] = useState(editing ? formatMinutes(editing.startMinutes) : '09:00')
  const [end, setEnd] = useState(editing ? formatMinutes(editing.endMinutes) : '11:00')
  const [employeeId, setEmployeeId] = useState(editing?.employeeId ?? defaultEmployeeId ?? data.employees[0]?.id ?? '')
  // In create mode the selection follows the best-ranked available employee until the user (or the calendar filter) picks one.
  const [employeeChosen, setEmployeeChosen] = useState(Boolean(editing) || Boolean(defaultEmployeeId))
  const [switchState, setSwitchState] = useState<KeyedFeedback<string>>({ key: '', value: '' })
  const [lostName, setLostName] = useState('')
  const inputKey = formKey(customerId, date, start, end, employeeId)
  // Feedback belongs to the values it was produced for; once any input changes it is outdated.
  const [errorState, setErrorState] = useState<KeyedFeedback<string[]>>({ key: '', value: NO_ERRORS })
  const setErrors = (messages: string[]) => setErrorState({ key: inputKey, value: messages })
  const errors = currentFeedback(errorState, inputKey, NO_ERRORS)
  const [successState, setSuccessState] = useState<KeyedFeedback<string>>({ key: '', value: '' })
  const success = currentFeedback(successState, inputKey, '')
  const previousKey = useRef(inputKey)
  useEffect(() => {
    if (previousKey.current === inputKey) return
    previousKey.current = inputKey
    setSuccessState((s) => (s.key === inputKey ? s : { key: '', value: '' }))
    onInputChange()
  }, [inputKey, onInputChange])
  const errorRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)

  // Follow the calendar selection when it changes (create mode only).
  const [prevDefaults, setPrevDefaults] = useState({ defaultDate, defaultEmployeeId })
  if (prevDefaults.defaultDate !== defaultDate || prevDefaults.defaultEmployeeId !== defaultEmployeeId) {
    setPrevDefaults({ defaultDate, defaultEmployeeId })
    if (!editing) {
      setDate(defaultDate)
      if (defaultEmployeeId) {
        setEmployeeId(defaultEmployeeId)
        setEmployeeChosen(true)
      }
    }
  }

  useEffect(() => {
    if (errors.length > 0) errorRef.current?.focus()
  }, [errors])

  useEffect(() => {
    if (editing) headingRef.current?.focus()
  }, [editing])

  const startMinutes = parseTime(start)
  const endMinutes = parseTime(end)
  const canPreview = Boolean(customerId && date && startMinutes !== null && endMinutes !== null)
  const availability =
    canPreview && startMinutes !== null && endMinutes !== null
      ? checkAllEmployees(data, { customerId, date, startMinutes, endMinutes }, { ignoreAppointmentId: editing?.id })
      : []
  const selected = availability.find((r) => r.employee.id === employeeId)
  // Rates describe the schedule before this appointment is added; the edited appointment itself is left out.
  const ratesData = editing ? { ...data, appointments: data.appointments.filter((a) => a.id !== editing.id) } : data
  const availableIds = new Set(availability.filter((r) => r.reasons.length === 0).map((r) => r.employee.id))
  const ranked =
    canPreview && startMinutes !== null && endMinutes !== null
      ? rankAvailableEmployees(
          ratesData,
          { customerId, date, startMinutes, endMinutes },
          data.employees.filter((e) => availableIds.has(e.id)),
        )
      : []
  const orderedEmployees: { employee: Employee; rates?: RankedEmployee }[] = canPreview
    ? [
        ...ranked.map((r) => ({ employee: r.employee, rates: r })),
        ...data.employees.filter((e) => !availableIds.has(e.id)).map((employee) => ({ employee })),
      ]
    : data.employees.map((employee) => ({ employee }))

  // Create mode: keep the chosen employee while available, otherwise select the best-ranked available one (or none).
  const noneAvailable = !editing && canPreview && ranked.length === 0
  if (!editing && canPreview) {
    const best = ranked[0]?.employee
    const keep = employeeChosen && availableIds.has(employeeId)
    const target = keep ? employeeId : (best?.id ?? '')
    if (target !== employeeId) {
      const previousName = data.employees.find((e) => e.id === employeeId)?.name ?? lostName
      setEmployeeId(target)
      // Remember who was lost while nobody is available, so the notice survives passing through an empty state.
      setLostName(target ? '' : previousName)
      const message =
        employeeChosen && previousName && previousName !== best?.name
          ? best
            ? `${previousName} ei ole käytettävissä valitulla ajalla. Valittiin ${best.name}.`
            : `${previousName} ei ole käytettävissä valitulla ajalla.`
          : ''
      setSwitchState({ key: formKey(customerId, date, start, end, target), value: message })
    }
  }
  const switchNotice = currentFeedback(switchState, inputKey, '')
  const warnings =
    selected && selected.reasons.length === 0 && startMinutes !== null && endMinutes !== null
      ? checkBreakWarnings(data, { customerId, employeeId, date, startMinutes, endMinutes }, { ignoreAppointmentId: editing?.id })
      : []

  function submit(event: FormEvent) {
    event.preventDefault()
    setSuccessState({ key: '', value: '' })
    const problems: string[] = []
    if (!customerId) problems.push('Valitse asiakas.')
    if (!date) problems.push('Valitse päivämäärä.')
    if (startMinutes === null) problems.push('Anna alkamisaika muodossa tt:mm.')
    if (endMinutes === null) problems.push('Anna päättymisaika muodossa tt:mm.')
    if (!employeeId) problems.push('Valitse työntekijä.')
    if (problems.length === 0 && startMinutes !== null && endMinutes !== null) {
      const proposal = { customerId, employeeId, date, startMinutes, endMinutes }
      const reasons: UnavailableReason[] = checkEmployeeAvailability(data, proposal, {
        ignoreAppointmentId: editing?.id,
      })
      if (reasons.length === 0) {
        setErrors([])
        if (editing) {
          dispatch({ type: 'update-appointment', appointmentId: editing.id, changes: proposal })
          onSaved(editing.id, date)
          return
        }
        const id = nextAppointmentId(data.appointments)
        dispatch({ type: 'create-appointment', appointment: buildAppointment(id, proposal) })
        setCustomerId('')
        // Keyed to the values after the customer reset, so the message survives only until the next edit.
        setSuccessState({ key: formKey('', date, start, end, employeeId), value: 'Käynti on lisätty kalenteriin.' })
        onCreated(id, date)
        return
      }
      problems.push(...relevantReasons(reasons).map((r) => reasonMessage(r, data)))
    }
    setErrors(problems)
  }

  return (
    <section className="panel" aria-labelledby="form-heading">
      <h3 id="form-heading" ref={headingRef} tabIndex={-1}>
        {editing ? 'Muokkaa siivouskäyntiä' : 'Uusi siivouskäynti'}
      </h3>
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="apt-customer">Asiakas</label>
          <select id="apt-customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            <option value="">Valitse asiakas</option>
            {data.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.district})
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="apt-date">Päivämäärä</label>
          <input id="apt-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="field-row">
          <TimeSelect id="apt-start" label="Alkaa" value={start} onChange={setStart} />
          <TimeSelect id="apt-end" label="Päättyy" value={end} onChange={setEnd} />
        </div>
        <fieldset>
          <legend>Työntekijä</legend>
          {orderedEmployees.map(({ employee, rates }) => {
            const result = availability.find((r) => r.employee.id === employee.id)
            const free = result ? result.reasons.length === 0 : null
            const shown = result ? relevantReasons(result.reasons) : []
            return (
              <div key={employee.id} className="radio-option">
                <label>
                  <input
                    type="radio"
                    name="apt-employee"
                    value={employee.id}
                    checked={employeeId === employee.id}
                    disabled={!editing && free === false}
                    onChange={() => {
                      setEmployeeId(employee.id)
                      setEmployeeChosen(true)
                    }}
                  />{' '}
                  {employee.name}
                  {free === true && <span className="avail avail-yes"> ✓ Käytettävissä</span>}
                  {free === false && <span className="avail avail-no"> ✕ Ei käytettävissä</span>}
                </label>
                {rates && (
                  <p className="hint rate-line">
                    <span className="nowrap">Päivän varausaste {rates.dailyLoadPercent} %</span> ·{' '}
                    <span className="nowrap">Viikon varausaste {rates.weeklyLoadPercent} %</span>
                  </p>
                )}
                {shown.length > 0 && (
                  <ul className="reason-list">
                    {shown.map((r, i) => (
                      <li key={i}>{reasonMessage(r, data)}</li>
                    ))}
                  </ul>
                )}
              </div>
            )
          })}
          {!canPreview && <p className="hint">Valitse asiakas ja aika nähdäksesi työntekijöiden vapaat ajat.</p>}
          {switchNotice && (
            <p role="status" className="hint">
              ℹ {switchNotice}
            </p>
          )}
          {noneAvailable && (
            <p role="status" className="hint">
              Yksikään työntekijä ei ole käytettävissä valitulla ajalla. Muuta aikaa tai asiakasta.
            </p>
          )}
        </fieldset>
        {warnings.length > 0 && (
          <div className="form-warnings" role="note">
            {warnings.map((w) => (
              <p key={w.code}>
                <span aria-hidden="true">ℹ </span>
                {warningMessage(w)}
              </p>
            ))}
          </div>
        )}
        {errors.length > 0 && (
          <div ref={errorRef} tabIndex={-1} role="alert" className="form-errors">
            <p>{editing ? 'Muutoksia ei voitu tallentaa:' : 'Käyntiä ei voitu lisätä:'}</p>
            <ul>
              {errors.map((message, i) => (
                <li key={i}>{message}</li>
              ))}
            </ul>
          </div>
        )}
        {success && (
          <p role="status" className="form-success">
            ✓ {success}
          </p>
        )}
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={noneAvailable}>
            {editing ? 'Tallenna muutokset' : 'Lisää käynti'}
          </button>
          {editing && (
            <button type="button" className="btn" onClick={onCancelEdit}>
              Peruuta muokkaus
            </button>
          )}
        </div>
      </form>
    </section>
  )
}
