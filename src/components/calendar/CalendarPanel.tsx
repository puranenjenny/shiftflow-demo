import { useState } from 'react'
import { addDays, formatDateFi, isoWeekNumber, toIsoDate, weekDates } from '../../domain/dates'
import type { IsoDate } from '../../domain/types'
import { useApp } from '../../state/AppContext'
import { AppointmentDetails } from './AppointmentDetails'
import { AppointmentForm } from './AppointmentForm'
import { DayView, WeekView } from './CalendarViews'

type ViewMode = 'week' | 'day'

interface Props {
  /** Employee view: show only this employee, read-only. Supervisor view: omit. */
  fixedEmployeeId?: string
  allowCreate?: boolean
}

export function CalendarPanel({ fixedEmployeeId, allowCreate = false }: Props) {
  const { state } = useApp()
  const { data } = state
  const [today] = useState<IsoDate>(() => toIsoDate(new Date()))
  const [view, setView] = useState<ViewMode>('week')
  const [date, setDate] = useState<IsoDate>(today)
  const [filter, setFilter] = useState('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const employeeFilter = fixedEmployeeId ?? filter
  const employees = data.employees.filter((e) => employeeFilter === 'all' || e.id === employeeFilter)
  const days = weekDates(date)
  const step = view === 'week' ? 7 : 1
  const label =
    view === 'week'
      ? `Viikko ${isoWeekNumber(date)} · ${formatDateFi(days[0] ?? date, false)}–${formatDateFi(days[6] ?? date)}`
      : formatDateFi(date)
  const selected = data.appointments.find((a) => a.id === selectedId) ?? null
  const shared = { data, date, today, employees, selectedId, onSelect: setSelectedId }

  return (
    <div className={allowCreate ? 'calendar-layout' : 'calendar-layout calendar-layout--single'}>
      <div className="calendar-main">
        <div className="toolbar" role="toolbar" aria-label="Kalenterin ohjaus">
          <div className="toolbar-group">
            <button type="button" className="btn" onClick={() => setDate(addDays(date, -step))}>
              ← {view === 'week' ? 'Edellinen viikko' : 'Edellinen päivä'}
            </button>
            <button type="button" className="btn" onClick={() => setDate(today)}>
              Tänään
            </button>
            <button type="button" className="btn" onClick={() => setDate(addDays(date, step))}>
              {view === 'week' ? 'Seuraava viikko' : 'Seuraava päivä'} →
            </button>
          </div>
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
              <label htmlFor="employee-filter">Näytä työntekijä</label>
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
        <h3 className="range-label" aria-live="polite">
          {label}
        </h3>
        {!allowCreate && selected && (
          <AppointmentDetails appointment={selected} data={data} onClose={() => setSelectedId(null)} />
        )}
        {view === 'week' ? (
          <WeekView {...shared} days={days} onOpenDay={(d) => { setDate(d); setView('day') }} />
        ) : (
          <DayView {...shared} />
        )}
      </div>
      <div className="calendar-side">
        {allowCreate && selected && (
          <AppointmentDetails appointment={selected} data={data} onClose={() => setSelectedId(null)} />
        )}
        {allowCreate && (
          <AppointmentForm
            defaultDate={date}
            defaultEmployeeId={employeeFilter === 'all' ? null : employeeFilter}
            onCreated={(id, createdDate) => {
              setDate(createdDate)
              setSelectedId(id)
            }}
          />
        )}
      </div>
    </div>
  )
}
