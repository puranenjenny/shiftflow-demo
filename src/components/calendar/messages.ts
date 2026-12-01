import type { SchedulingData, UnavailableReason } from '../../domain/availability'
import type { BreakWarning } from '../../domain/breakWarnings'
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

/** UI filter: when the employee is off or fully absent that day, other conflicts (breaks, overlaps,
 * travel) are noise, so only the blocking reason is shown. The domain keeps reporting everything.
 */
export function relevantReasons(reasons: UnavailableReason[]): UnavailableReason[] {
  const dayOff = reasons.filter((r) => r.code === 'day-off')
  if (dayOff.length > 0) return dayOff
  const fullDayAbsence = reasons.filter((r) => r.code === 'absence' && r.fullDay)
  return fullDayAbsence.length > 0 ? fullDayAbsence.slice(0, 1) : reasons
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

const durationFi = (minutes: number) => {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return [h > 0 ? `${h} h` : '', m > 0 ? `${m} min` : ''].filter(Boolean).join(' ')
}

/** Translates a non-blocking break reminder into Finnish. */
export function warningMessage(warning: BreakWarning): string {
  return `Taukomuistutus: Suunniteltu työjakso on ${durationFi(warning.workMinutes)} ilman riittävää taukoa. Huolehdi vähintään ${warning.minBreakMinutes} minuutin tauosta.`
}

export function absenceLabel(startDate: string, endDate: string, timeRange?: TimeRange): string {
  const days = startDate === endDate ? formatDateFi(startDate) : `${formatDateFi(startDate)}–${formatDateFi(endDate)}`
  return timeRange ? `${days} ${range(timeRange)}` : days
}
