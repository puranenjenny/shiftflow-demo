import type { SchedulingData, UnavailableReason } from '../../domain/availability'
import type { AbsenceProblem } from '../../domain/absences'
import type { BreakWarning } from '../../domain/breakWarnings'
import { formatMinutes, formatDateFi } from '../../domain/dates'
import type { AbsenceCategory, AppointmentStatus, TimeRange } from '../../domain/types'

export const range = (r: TimeRange) => `${formatMinutes(r.startMinutes)}–${formatMinutes(r.endMinutes)}`

export const ABSENCE_LABEL: Record<AbsenceCategory, string> = {
  sick: 'Sairauspoissaolo',
  other: 'Muu poissaolo',
}

export const ABSENCE_ABBR: Record<AbsenceCategory, string> = {
  sick: 'S',
  other: 'M',
}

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
      return `Työntekijä on poissa (${ABSENCE_LABEL[reason.category]}).`
    case 'overlap':
      return `Aika menee päällekkäin käynnin kanssa: ${describe(reason.appointmentId)}.`
    case 'insufficient-travel': {
      const where = reason.direction === 'before' ? 'edellisen' : 'seuraavan'
      return `Matka-aika ${where} käynnin (${describe(reason.appointmentId)}) kanssa ei riitä: tarvitaan ${reason.requiredMinutes} min yhtäjaksoisesti, vapaana ${reason.availableMinutes} min.`
    }
  }
}

export const durationFi = (minutes: number) => {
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

/** Explanation shown after an absence is saved; handles zero, one and many affected appointments. */
export function absenceSavedDetail(affected: number, audience: 'employee' | 'supervisor'): string {
  if (affected === 0) return 'Poissaolo ei vaikuta yhteenkään käyntiin.'
  const effect =
    affected === 1
      ? 'Poissaolo vaikuttaa 1 käyntiin, jolle on etsitty sijaista automaattisesti.'
      : `Poissaolo vaikuttaa ${affected} käyntiin, joille on etsitty sijaisia automaattisesti.`
  return audience === 'employee' ? `${effect} Sinun ei tarvitse etsiä sijaista itse.` : effect
}

/** Wording for the confirmation dialog shown before an absence is saved. */
export function absenceConfirmationText(affected: number) {
  const count =
    affected === 0
      ? 'Ei vaikutusta käynteihin'
      : affected === 1
        ? '1 käynti tarvitsee sijaisen'
        : `${affected} käyntiä tarvitsee sijaisen`
  const description =
    affected === 0
      ? 'Poissaolo ei vaikuta yhteenkään käyntiin.'
      : 'Sijaisjärjestelyt käynnistyvät automaattisesti: sopiville työntekijöille lähetetään sijaispyynnöt.'
  return { count, description }
}

export function absenceProblemMessage(problem: AbsenceProblem): string {
  switch (problem.code) {
    case 'unknown-employee':
      return 'Valitse työntekijä.'
    case 'invalid-date-range':
      return 'Valitse alkamis- ja päättymispäivä. Päättymispäivä ei voi olla ennen alkamispäivää.'
    case 'in-past':
      return 'Poissaolo voi alkaa aikaisintaan tänään.'
    case 'same-day-not-allowed':
      return 'Poissaoloa ei voi ilmoittaa samalle päivälle. Ilmoita äkillisestä poissaolosta soittamalla esihenkilöllesi.'
    case 'invalid-time-range':
      return 'Päättymisajan on oltava alkamisajan jälkeen.'
    case 'overlapping-absence':
      return 'Työntekijällä on jo poissaolo, joka menee päällekkäin valitun ajan kanssa.'
  }
}