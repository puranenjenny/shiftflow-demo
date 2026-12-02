import { formatDateFi, formatMinutes, weekdayName } from '../../domain/dates'
import type { CleaningAppointment } from '../../domain/types'

/** Compact appointment summary: "**Ke 2.12.2026 klo 08:00–10:00**" (the whole line is bold). */
export function AppointmentWhen({ appointment: a }: { appointment: Pick<CleaningAppointment, 'date' | 'startMinutes' | 'endMinutes'> }) {
  return (
    <strong>
      {weekdayName(a.date, true)} {formatDateFi(a.date)} klo {formatMinutes(a.startMinutes)}–{formatMinutes(a.endMinutes)}
    </strong>
  )
}
