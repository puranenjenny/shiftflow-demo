import { useCallback, useState } from 'react'
import { addDays, formatDateFi, isoWeekNumber, toIsoDate, weekDates } from '../../domain/dates'
import type { IsoDate } from '../../domain/types'
import { useApp } from '../../state/AppContext'
import { AppointmentDetails } from './AppointmentDetails'
import { AppointmentForm } from './AppointmentForm'
import { AbsenceLegend, DayView, WeekView } from './CalendarViews'

type ViewMode = 'week' | 'day'

interface Props {
  /** Employee view: show only this employee, read-only. Supervisor view: omit. */
  fixedEmployeeId?: string
  allowCreate?: boolean
}

export function CalendarPanel({ fixedEmployeeId, allowCreate = false }: Props) {
  const { state, dispatch } = useApp()
  const { data } = state
  const [today] = useState<IsoDate>(() => toIsoDate(new Date()))
  const [view, setView] = useState<ViewMode>('week')
  const [date, setDate] = useState<IsoDate>(today)
  const [filter, setFilter] = useState('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [flash, setFlash] = useState<string | null>(null)
  const clearFlash = useCallback(() => setFlash(null), [])

  const employeeFilter = fixedEmployeeId ?? filter
  const employees = data.employees.filter((e) => employeeFilter === 'all' || e.id === employeeFilter)
  const days = weekDates(date)
  const step = view === 'week' ? 7 : 1
  const label =
    view === 'week'
      ? `Viikko ${isoWeekNumber(date)} · ${formatDateFi(days[0] ?? date, false)}–${formatDateFi(days[6] ?? date)}`
      : formatDateFi(date)
  const selected = data.appointments.find((a) => a.id === selectedId) ?? null
  const editing = allowCreate && editingId ? (data.appointments.find((a) => a.id === editingId) ?? null) : null
  const shared = {
    data,
    date,
    today,
    employees,
    selectedId,
    fullAbsenceNames: Boolean(fixedEmployeeId),
    onSelect: (id: string) => {
      setSelectedId(id)
      setEditingId(null)
      setFlash(null)
    },
  }
  const details = selected && (
    <AppointmentDetails
      appointment={selected}
      data={data}
      onClose={() => {
        setSelectedId(null)
        setEditingId(null)
      }}
      onEdit={allowCreate ? () => { setEditingId(selected.id); setFlash(null) } : undefined}
      onCancelAppointment={
        allowCreate
          ? () => {
              dispatch({ type: 'cancel-appointment', appointmentId: selected.id })
              setEditingId(null)
              setFlash('Käynti on peruttu.')
            }
          : undefined
      }
      onDeleteAppointment={
        allowCreate
          ? () => {
              dispatch({ type: 'delete-appointment', appointmentId: selected.id })
              setSelectedId(null)
              setEditingId(null)
              setFlash('Käynti on poistettu kalenterista.')
            }
          : undefined
      }
    />
  )

  return (
    <div className={allowCreate ? 'calendar-layout' : 'calendar-layout calendar-layout--single'}>
      <div className="calendar-main">
        <div className="toolbar" role="toolbar" aria-label="Kalenterin ohjaus">
          <div className="toolbar-row">
            <div className="toolbar-group">
              <button type="button" className="btn" aria-pressed={view === 'week'} onClick={() => setView('week')}>
                Viikko
              </button>
              <button type="button" className="btn" aria-pressed={view === 'day'} onClick={() => setView('day')}>
                Päivä
              </button>
            </div>
            {!fixedEmployeeId && (
              <div className="field toolbar-field">
                <label htmlFor="employee-filter" className="visually-hidden">
                  Näytä työntekijä
                </label>
                <select id="employee-filter" value={filter} onChange={(e) => setFilter(e.target.value)}>
                  <option value="all">Kaikki työntekijät</option>
                  {data.employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="toolbar-row toolbar-nav">
            <button type="button" className="btn" aria-label={view === 'week' ? 'Edellinen viikko' : 'Edellinen päivä'} onClick={() => setDate(addDays(date, -step))}>
              ← Edellinen
            </button>
            <button type="button" className="btn" aria-label="Siirry tähän päivään" onClick={() => setDate(today)}>
              Tänään
            </button>
            <button type="button" className="btn" aria-label={view === 'week' ? 'Seuraava viikko' : 'Seuraava päivä'} onClick={() => setDate(addDays(date, step))}>
              Seuraava →
            </button>
          </div>
        </div>
        <h3 className="range-label" aria-live="polite">
          {label}
        </h3>
        {view === 'week' ? (
          <WeekView {...shared} days={days} onOpenDay={(d) => { setDate(d); setView('day') }} />
        ) : (
          <DayView {...shared} />
        )}
        {!fixedEmployeeId && <AbsenceLegend />}
        {!allowCreate && details && <div className="details-below">{details}</div>}
      </div>
      <div className="calendar-side">
        {allowCreate && (
          <p role="status" className={flash ? 'form-success panel flash' : 'visually-hidden'}>
            {flash}
          </p>
        )}
        {allowCreate && details}
        {allowCreate && (
          <AppointmentForm
            key={editing?.id ?? 'new'}
            editing={editing ?? undefined}
            defaultDate={date}
            defaultEmployeeId={employeeFilter === 'all' ? null : employeeFilter}
            onCreated={(id, createdDate) => {
              setFlash(null)
              setDate(createdDate)
              setSelectedId(id)
            }}
            onSaved={(id, savedDate) => {
              setEditingId(null)
              setDate(savedDate)
              setSelectedId(id)
              setFlash('Käynti on päivitetty.')
            }}
            onCancelEdit={() => setEditingId(null)}
            onInputChange={clearFlash}
          />
        )}
      </div>
    </div>
  )
}
