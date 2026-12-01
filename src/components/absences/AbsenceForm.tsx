import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { findAffectedAppointments, nextAbsenceId, validateAbsence } from '../../domain/absences'
import type { AbsenceInput } from '../../domain/absences'
import { addDays, formatDateFi, parseTime, toIsoDate } from '../../domain/dates'
import type { AbsenceCategory, EmployeeAbsence } from '../../domain/types'
import { useApp } from '../../state/AppContext'
import { ConfirmDialog } from '../ConfirmDialog'
import { TimeSelect } from '../TimeSelect'
import { ABSENCE_LABEL, absenceConfirmationText, absenceProblemMessage, absenceSavedDetail, range } from '../calendar/messages'

interface Props {
  /** Employee view: the absence is always registered for this employee. Supervisor view: omit. */
  lockedEmployeeId?: string
  audience: 'employee' | 'supervisor'
  /** Render inside another panel: no own panel chrome, subheading level. */
  embedded?: boolean
}

interface Feedback {
  kind: 'error' | 'success'
  messages: string[]
}

/** Shared absence registration form used by both roles. */
export function AbsenceForm({ lockedEmployeeId, audience, embedded = false }: Props) {
  const { state, dispatch } = useApp()
  const { data } = state
  const [today] = useState(() => toIsoDate(new Date()))
  const [employeeId, setEmployeeId] = useState(data.employees[0]?.id ?? '')
  const [category, setCategory] = useState<AbsenceCategory>('sick')
  const [startDate, setStartDate] = useState(audience === 'employee' ? addDays(today, 1) : today)
  const [endDate, setEndDate] = useState(audience === 'employee' ? addDays(today, 1) : today)
  const [fullDay, setFullDay] = useState(true)
  const [start, setStart] = useState('08:00')
  const [end, setEnd] = useState('12:00')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [pending, setPending] = useState<{ input: AbsenceInput; affected: number } | null>(null)
  const alertRef = useRef<HTMLDivElement>(null)
  const effectiveEmployeeId = lockedEmployeeId ?? employeeId
  const sameDayBlocked = audience === 'employee' && startDate === today

  useEffect(() => {
    if (feedback?.kind === 'error') alertRef.current?.focus()
  }, [feedback])

  // Any edit makes earlier feedback and an open confirmation outdated.
  const edit = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value)
    setFeedback(null)
    setPending(null)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const input: AbsenceInput = {
      employeeId: effectiveEmployeeId,
      category,
      startDate,
      endDate,
      ...(fullDay ? {} : { timeRange: { startMinutes: parseTime(start) ?? NaN, endMinutes: parseTime(end) ?? NaN } }),
    }
    const problems = validateAbsence(data, input, today, audience)
    if (problems.length > 0) {
      setFeedback({ kind: 'error', messages: problems.map(absenceProblemMessage) })
      return
    }
    const absence: EmployeeAbsence = { id: nextAbsenceId(data.absences), ...input }
    setPending({ input, affected: findAffectedAppointments(data.appointments, absence).length })
  }

  const confirm = () => {
    if (!pending) return
    const { input } = pending
    setPending(null)
    // Revalidate against the current state: it may have changed while the dialog was open.
    const problems = validateAbsence(data, input, today, audience)
    if (problems.length > 0) {
      setFeedback({ kind: 'error', messages: problems.map(absenceProblemMessage) })
      return
    }
    const absence: EmployeeAbsence = { id: nextAbsenceId(data.absences), ...input }
    const affected = findAffectedAppointments(data.appointments, absence).length
    dispatch({ type: 'add-absence', absence, today, now: new Date().toISOString() })
    setFeedback({ kind: 'success', messages: ['Poissaolo on tallennettu.', absenceSavedDetail(affected, audience)] })
  }

  const id = (name: string) => `abs-${name}-${audience}`
  const confirmText = absenceConfirmationText(pending?.affected ?? 0)
  const pendingEmployee = data.employees.find((e) => e.id === pending?.input.employeeId)?.name ?? ''

  const Wrapper = embedded ? 'div' : 'section'

  return (
    <Wrapper className={embedded ? undefined : 'panel'} aria-labelledby={id('heading')}>
      {embedded ? <h4 id={id('heading')}>Ilmoita poissaolo</h4> : <h3 id={id('heading')}>Ilmoita poissaolo</h3>}
      <form onSubmit={submit} noValidate>
        {!lockedEmployeeId && (
          <div className="field">
            <label htmlFor={id('employee')}>Työntekijä</label>
            <select id={id('employee')} value={employeeId} onChange={(e) => edit(setEmployeeId)(e.target.value)}>
              {data.employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="field">
          <label htmlFor={id('category')}>Poissaolon syy</label>
          <select id={id('category')} value={category} onChange={(e) => edit(setCategory)(e.target.value as AbsenceCategory)}>
            {(Object.keys(ABSENCE_LABEL) as AbsenceCategory[]).map((c) => (
              <option key={c} value={c}>
                {ABSENCE_LABEL[c]}
              </option>
            ))}
          </select>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor={id('start-date')}>Alkaa</label>
            <input
              id={id('start-date')}
              type="date"
              min={audience === 'employee' ? addDays(today, 1) : today}
              value={startDate}
              onChange={(e) => {
                edit(setStartDate)(e.target.value)
                if (endDate < e.target.value) setEndDate(e.target.value)
              }}
            />
          </div>
          <div className="field">
            <label htmlFor={id('end-date')}>Päättyy</label>
            <input id={id('end-date')} type="date" min={startDate || today} value={endDate} onChange={(e) => edit(setEndDate)(e.target.value)} />
          </div>
        </div>
        <div className="radio-option">
          <input id={id('full-day')} type="checkbox" checked={fullDay} onChange={(e) => edit(setFullDay)(e.target.checked)} />
          <label htmlFor={id('full-day')}>Koko päivä</label>
        </div>
        {!fullDay && (
          <>
            <div className="field-row">
              <TimeSelect id={id('start')} label="Alkaa klo" value={start} onChange={edit(setStart)} />
              <TimeSelect id={id('end')} label="Päättyy klo" value={end} onChange={edit(setEnd)} />
            </div>
            <p className="hint">Kellonaika koskee jokaista poissaolopäivää.</p>
          </>
        )}
        {feedback?.kind === 'error' && (
          <div ref={alertRef} tabIndex={-1} role="alert" className="form-errors">
            <ul>
              {feedback.messages.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        )}
        {sameDayBlocked && !feedback && (
          <p className="form-errors" role="alert">
            {absenceProblemMessage({ code: 'same-day-not-allowed' })}
          </p>
        )}
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={sameDayBlocked}>
            Tallenna poissaolo
          </button>
        </div>
        <div role="status">
          {feedback?.kind === 'success' && (
            <div className="absence-success">
              <span className="absence-success-icon" aria-hidden="true">
                ✓
              </span>
              <div>
                <p className="absence-success-title">{feedback.messages[0]}</p>
                <p>{feedback.messages[1]}</p>
              </div>
            </div>
          )}
        </div>
      </form>
      <ConfirmDialog
        open={pending !== null}
        title="Vahvista poissaolo"
        description={confirmText.description}
        details={
          pending
            ? [
                { label: 'Työntekijä', value: pendingEmployee },
                { label: 'Poissaolon syy', value: ABSENCE_LABEL[pending.input.category] },
                {
                  label: 'Päivät',
                  value:
                    pending.input.startDate === pending.input.endDate
                      ? formatDateFi(pending.input.startDate)
                      : `${formatDateFi(pending.input.startDate)}–${formatDateFi(pending.input.endDate)}`,
                },
                {
                  label: 'Aika',
                  value: pending.input.timeRange ? `Klo ${range(pending.input.timeRange)}` : 'Koko päivä',
                },
                { label: 'Vaikutus', value: confirmText.count },
              ]
            : []
        }
        confirmLabel="Vahvista poissaolo"
        cancelLabel="Takaisin"
        confirmTone="primary"
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </Wrapper>
  )
}
