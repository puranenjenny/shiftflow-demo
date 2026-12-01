import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { checkAllEmployees, checkEmployeeAvailability } from '../../domain/availability'
import type { UnavailableReason } from '../../domain/availability'
import { buildAppointment, nextAppointmentId } from '../../domain/appointments'
import { parseTime } from '../../domain/dates'
import type { IsoDate } from '../../domain/types'
import { useApp } from '../../state/AppContext'
import { reasonMessage } from './messages'

interface Props {
  /** Defaults taken from the calendar; changing them updates the form. */
  defaultDate: IsoDate
  defaultEmployeeId: string | null
  onCreated: (appointmentId: string, date: IsoDate) => void
}

export function AppointmentForm({ defaultDate, defaultEmployeeId, onCreated }: Props) {
  const { state, dispatch } = useApp()
  const { data } = state
  const [customerId, setCustomerId] = useState('')
  const [date, setDate] = useState(defaultDate)
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('11:00')
  const [employeeId, setEmployeeId] = useState(defaultEmployeeId ?? data.employees[0]?.id ?? '')
  const [errors, setErrors] = useState<string[]>([])
  const [success, setSuccess] = useState('')
  const errorRef = useRef<HTMLDivElement>(null)

  // Follow the calendar selection when it changes.
  const [prevDefaults, setPrevDefaults] = useState({ defaultDate, defaultEmployeeId })
  if (prevDefaults.defaultDate !== defaultDate || prevDefaults.defaultEmployeeId !== defaultEmployeeId) {
    setPrevDefaults({ defaultDate, defaultEmployeeId })
    setDate(defaultDate)
    if (defaultEmployeeId) setEmployeeId(defaultEmployeeId)
  }

  useEffect(() => {
    if (errors.length > 0) errorRef.current?.focus()
  }, [errors])

  const startMinutes = parseTime(start)
  const endMinutes = parseTime(end)
  const canPreview = Boolean(customerId && date && startMinutes !== null && endMinutes !== null)
  const availability =
    canPreview && startMinutes !== null && endMinutes !== null
      ? checkAllEmployees(data, { customerId, date, startMinutes, endMinutes })
      : []

  function submit(event: FormEvent) {
    event.preventDefault()
    setSuccess('')
    const problems: string[] = []
    if (!customerId) problems.push('Valitse asiakas.')
    if (!date) problems.push('Valitse päivämäärä.')
    if (startMinutes === null) problems.push('Anna alkamisaika muodossa tt:mm.')
    if (endMinutes === null) problems.push('Anna päättymisaika muodossa tt:mm.')
    if (!employeeId) problems.push('Valitse työntekijä.')
    if (problems.length === 0 && startMinutes !== null && endMinutes !== null) {
      const proposal = { customerId, employeeId, date, startMinutes, endMinutes }
      const reasons: UnavailableReason[] = checkEmployeeAvailability(data, proposal)
      if (reasons.length === 0) {
        const id = nextAppointmentId(data.appointments)
        dispatch({ type: 'create-appointment', appointment: buildAppointment(id, proposal) })
        setErrors([])
        setCustomerId('')
        setSuccess('Käynti on lisätty kalenteriin.')
        onCreated(id, date)
        return
      }
      problems.push(...reasons.map((r) => reasonMessage(r, data)))
    }
    setErrors(problems)
  }

  return (
    <section className="panel" aria-labelledby="form-heading">
      <h3 id="form-heading">Uusi siivouskäynti</h3>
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
          <div className="field">
            <label htmlFor="apt-start">Alkaa</label>
            <input id="apt-start" type="time" step={900} value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="apt-end">Päättyy</label>
            <input id="apt-end" type="time" step={900} value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
        </div>
        <fieldset>
          <legend>Työntekijä</legend>
          {data.employees.map((employee) => {
            const result = availability.find((r) => r.employee.id === employee.id)
            const free = result ? result.reasons.length === 0 : null
            return (
              <div key={employee.id} className="radio-option">
                <label>
                  <input
                    type="radio"
                    name="apt-employee"
                    value={employee.id}
                    checked={employeeId === employee.id}
                    onChange={() => setEmployeeId(employee.id)}
                  />{' '}
                  {employee.name}
                  {free === true && <span className="avail avail-yes"> ✓ Vapaa</span>}
                  {free === false && <span className="avail avail-no"> ✕ Ei vapaana</span>}
                </label>
                {result && result.reasons.length > 0 && (
                  <ul className="reason-list">
                    {result.reasons.map((r, i) => (
                      <li key={i}>{reasonMessage(r, data)}</li>
                    ))}
                  </ul>
                )}
              </div>
            )
          })}
          {!canPreview && <p className="hint">Valitse asiakas ja aika nähdäksesi työntekijöiden vapaat ajat.</p>}
        </fieldset>
        {errors.length > 0 && (
          <div ref={errorRef} tabIndex={-1} role="alert" className="form-errors">
            <p>Käyntiä ei voitu lisätä:</p>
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
        <button type="submit" className="btn btn-primary">
          Lisää käynti
        </button>
      </form>
    </section>
  )
}
