import { formatDateFi, formatMinutes, weekdayName } from '../../domain/dates'
import type { CleaningAppointment } from '../../domain/types'

/** Compact appointment summary: "Ke **2.12.2026** Klo **08:00–10:00**" (only the date and times are bold). */
export function AppointmentWhen({ appointment: a }: { appointment: Pick<CleaningAppointment, 'date' | 'startMinutes' | 'endMinutes'> }) {
  return (
    <>
      {weekdayName(a.date, true)} <strong>{formatDateFi(a.date)}</strong> Klo{' '}
      <strong>
        {formatMinutes(a.startMinutes)}–{formatMinutes(a.endMinutes)}
      </strong>
    </>
  )
}
