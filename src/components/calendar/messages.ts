import type { SchedulingData, UnavailableReason } from '../../domain/availability'
import { formatMinutes, formatDateFi } from '../../domain/dates'
import type { AppointmentStatus, TimeRange } from '../../domain/types'

const range = (r: TimeRange) => `${formatMinutes(r.startMinutes)}–${formatMinutes(r.endMinutes)}`

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  scheduled: 'Varattu',
  'needs-substitute': 'Tarvitsee sijaisen',
  'replacement-requested': 'Sijaispyyntö lähetetty',
  cancelled: 'Peruttu',
}

export const STATUS_ICON: Record<AppointmentStatus, string> = {
  scheduled: '✓',
  'needs-substitute': '⚠',
  'replacement-requested': '⏳',
  cancelled: '✕',
}

export function needsAttention(status: AppointmentStatus): boolean {
  return status === 'needs-substitute' || status === 'replacement-requested'
}

/** Translates a structured reason into a Finnish sentence. */
export function reasonMessage(reason: UnavailableReason, data: SchedulingData): string {
  const describe = (appointmentId: string) => {
    const a = data.appointments.find((x) => x.id === appointmentId)
    const customer = data.customers.find((c) => c.id === a?.customerId)
    return a ? `${customer?.name ?? 'käynti'} ${range(a)}` : 'toinen käynti'
  }
  switch (reason.code) {
    case 'unknown-customer':
      return 'Valitse asiakas.'
    case 'unknown-employee':
      return 'Valitse työntekijä.'
    case 'invalid-time-range':
      return 'Päättymisajan on oltava alkamisajan jälkeen.'
    case 'too-short':
      return `Käynnin vähimmäiskesto on ${reason.minimumMinutes} minuuttia.`
    case 'day-off':
      return 'Työntekijällä on vapaapäivä.'
    case 'outside-working-hours':
      return `Aika on työvuoron (${range(reason.workingHours)}) ulkopuolella.`
    case 'break-conflict':
      return `Aika osuu taukoon (${range(reason.breakWindow)}).`
    case 'absence':
      return `Työntekijä on poissa (${reason.absenceReason}).`
    case 'overlap':
      return `Aika menee päällekkäin käynnin kanssa: ${describe(reason.appointmentId)}.`
    case 'insufficient-travel': {
      const where = reason.direction === 'before' ? 'edellisen' : 'seuraavan'
      return `Matka-aika ${where} käynnin (${describe(reason.appointmentId)}) kanssa ei riitä: tarvitaan ${reason.requiredMinutes} min yhtäjaksoisesti, vapaana ${reason.availableMinutes} min.`
    }
  }
}

export function absenceLabel(startDate: string, endDate: string, timeRange?: TimeRange): string {
  const days = startDate === endDate ? formatDateFi(startDate) : `${formatDateFi(startDate)}–${formatDateFi(endDate)}`
  return timeRange ? `${days} ${range(timeRange)}` : days
}
