import { formatDateFi, formatMinutes, weekdayName } from '../../domain/dates'
import type { SchedulingData } from '../../domain/availability'
import { absenceRangeOn, workingHoursOn } from '../../domain/availability'
import type { AbsenceCategory, CleaningAppointment, Employee, IsoDate, TimeRange } from '../../domain/types'
import { ABSENCE_ABBR, ABSENCE_LABEL, STATUS_ICON, STATUS_LABEL } from './messages'

interface CardProps {
  appointment: CleaningAppointment
  data: SchedulingData
  showEmployee: boolean
  selected: boolean
  onSelect: (id: string) => void
}

export function AppointmentCard({ appointment: a, data, showEmployee, selected, onSelect }: CardProps) {
  const customer = data.customers.find((c) => c.id === a.customerId)
  const employee = data.employees.find((e) => e.id === a.employeeId)
  const classes = ['appt-card']
  if (a.status === 'replacement-requested') classes.push('appt-pending')
  if (a.status === 'needs-substitute') classes.push('appt-unresolved')
  if (a.status === 'cancelled') classes.push('appt-cancelled')
  if (selected) classes.push('appt-selected')
  const needsSubstitute = a.status === 'needs-substitute' || a.status === 'replacement-requested'
  return (
    <button
      type="button"
      className={classes.join(' ')}
      aria-pressed={selected}
      onClick={() => onSelect(a.id)}
    >
      <span className="appt-time">
        {formatMinutes(a.startMinutes)}–{formatMinutes(a.endMinutes)}
      </span>
      <span className="appt-customer">{customer?.name ?? 'Tuntematon asiakas'}</span>
      {showEmployee && employee && !needsSubstitute && <span className="appt-meta">{employee.name}</span>}
      {customer?.district && <span className="appt-meta">{customer.district}</span>}
      <span className="appt-status">
        <span aria-hidden="true">{STATUS_ICON[a.status]} </span>
        {STATUS_LABEL[a.status]}
      </span>
    </button>
  )
}

/** Shift, break and absence lines for one employee on one date. */
export function AvailabilityInfo({ employee, date, data, fullNames = false }: { employee: Employee; date: IsoDate; data: SchedulingData; fullNames?: boolean }) {
  const hours = workingHoursOn(employee, date)
  const absences = data.absences.filter((a) => a.employeeId === employee.id && absenceRangeOn(a, date))
  return (
    <ul className="availability-info">
      {hours ? (
        <li>
          Työvuoro {formatMinutes(hours.startMinutes)}–{formatMinutes(hours.endMinutes)}
        </li>
      ) : (
        <li>Vapaapäivä</li>
      )}
      {absences.length > 0 && (
        <li>
          <AbsenceMarks fullNames={fullNames} items={absences.map((a) => ({ id: a.id, category: a.category, timeRange: a.timeRange }))} />
        </li>
      )}
    </ul>
  )
}

interface AbsenceMark {
  id: string
  category: AbsenceCategory
  timeRange?: TimeRange
  name?: string
}

/** Compact absence list: one row per absence. Short category code with the full name for assistive technology, or the full name when `fullNames` is set. */
function AbsenceMarks({ items, fullNames = false }: { items: AbsenceMark[]; fullNames?: boolean }) {
  return (
    <div className="absence-line">
      <span aria-hidden="true">⛔ </span>
      <strong>Poissa:</strong>
      <ul className="absence-rows">
        {items.map((m) => (
          <li key={m.id}>
            {m.name && <span>{m.name} </span>}
            {fullNames ? (
              <span>{ABSENCE_LABEL[m.category]}</span>
            ) : (
              <>
                <span className="visually-hidden">{ABSENCE_LABEL[m.category]}</span>
                <span aria-hidden="true" title={ABSENCE_LABEL[m.category]}>
                  ({ABSENCE_ABBR[m.category]})
                </span>
              </>
            )}
            {m.timeRange && ` ${formatMinutes(m.timeRange.startMinutes)}–${formatMinutes(m.timeRange.endMinutes)}`}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Shared legend for the absence abbreviations shown in the calendars. */
export function AbsenceLegend() {
  return (
    <p className="hint absence-legend">
      <span aria-hidden="true">⛔ </span>
      {(Object.keys(ABSENCE_ABBR) as AbsenceCategory[]).map((c) => `(${ABSENCE_ABBR[c]}) ${ABSENCE_LABEL[c]}`).join(' · ')}
    </p>
  )
}

interface ViewProps {
  data: SchedulingData
  date: IsoDate
  today: IsoDate
  employees: Employee[]
  selectedId: string | null
  onSelect: (id: string) => void
  onOpenDay?: (date: IsoDate) => void
  /** Employee view: show full absence category names instead of abbreviations. */
  fullAbsenceNames?: boolean
}

function byTime(a: CleaningAppointment, b: CleaningAppointment) {
  return a.startMinutes - b.startMinutes || a.endMinutes - b.endMinutes
}

function appointmentsFor(data: SchedulingData, employees: Employee[], date: IsoDate) {
  const ids = new Set(employees.map((e) => e.id))
  return data.appointments.filter((a) => a.date === date && ids.has(a.employeeId)).sort(byTime)
}

export function dayHeading(date: IsoDate, today: IsoDate, selected: IsoDate) {
  return (
    <>
      {weekdayName(date)} {formatDateFi(date, false)}
      {date === today && <span className="today-text"> · Tänään</span>}
      {date === selected && <span className="visually-hidden"> (valittu päivä)</span>}
    </>
  )
}

export function WeekView({ data, date, today, employees, selectedId, onSelect, onOpenDay, days, fullAbsenceNames }: ViewProps & { days: IsoDate[] }) {
  const single = employees.length === 1 ? employees[0] : undefined
  return (
    <div className="week-grid">
      {days.map((day) => {
        const items = appointmentsFor(data, employees, day)
        const absent = data.absences.flatMap((a) => {
          const e = employees.find((x) => x.id === a.employeeId)
          return e && !single && absenceRangeOn(a, day) ? [{ id: a.id, category: a.category, timeRange: a.timeRange, name: e.name }] : []
        })
        const classes = ['day-column']
        if (day === today) classes.push('is-today')
        if (day === date) classes.push('is-selected')
        return (
          <section key={day} className={classes.join(' ')} aria-labelledby={`day-${day}`}>
            <h3 id={`day-${day}`}>
              {onOpenDay ? (
                <button type="button" className="link-button" onClick={() => onOpenDay(day)}>
                  {dayHeading(day, today, date)}
                </button>
              ) : (
                dayHeading(day, today, date)
              )}
            </h3>
            {single && <AvailabilityInfo employee={single} date={day} data={data} fullNames={fullAbsenceNames} />}
            {absent.length > 0 && <AbsenceMarks items={absent} fullNames={fullAbsenceNames} />}
            {items.length === 0 ? (
              <p className="empty">Ei ajanvarauksia</p>
            ) : (
              <ul className="appt-list">
                {items.map((a) => (
                  <li key={a.id}>
                    <AppointmentCard appointment={a} data={data} showEmployee={!single} selected={a.id === selectedId} onSelect={onSelect} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}

export function DayView({ data, date, today, employees, selectedId, onSelect, fullAbsenceNames }: ViewProps) {
  return (
    <div className="day-view">
      <h3 className="day-title">{dayHeading(date, today, date)}</h3>
      {employees.map((employee) => {
        const items = appointmentsFor(data, [employee], date)
        return (
          <section key={employee.id} className="employee-lane" aria-labelledby={`lane-${employee.id}`}>
            <h4 id={`lane-${employee.id}`}>{employee.name}</h4>
            <AvailabilityInfo employee={employee} date={date} data={data} fullNames={fullAbsenceNames} />
            {items.length === 0 ? (
              <p className="empty">Ei ajanvarauksia</p>
            ) : (
              <ul className="appt-list">
                {items.map((a) => (
                  <li key={a.id}>
                    <AppointmentCard appointment={a} data={data} showEmployee={false} selected={a.id === selectedId} onSelect={onSelect} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
