import { absenceRangeOn, rangesOverlap } from './availability'
import type { SchedulingData } from './availability'
import type { AbsenceCategory, CleaningAppointment, EmployeeAbsence, IsoDate, TimeRange } from './types'

const MINUTES_PER_DAY = 24 * 60

export interface AbsenceInput {
  employeeId: string
  category: AbsenceCategory
  startDate: IsoDate
  endDate: IsoDate
  /** Omit for a full-day absence. */
  timeRange?: TimeRange
}

export type AbsenceProblem =
  | { code: 'unknown-employee' }
  | { code: 'invalid-date-range' }
  | { code: 'in-past' }
  | { code: 'same-day-not-allowed' }
  | { code: 'invalid-time-range' }
  | { code: 'overlapping-absence'; absenceId: string }

/** Time covered on each day of an absence; full-day absences cover the whole day. */
function dailyRange(absence: Pick<EmployeeAbsence, 'timeRange'>): TimeRange {
  return absence.timeRange ?? { startMinutes: 0, endMinutes: MINUTES_PER_DAY }
}

/** Two absences overlap when their dates intersect and their daily time ranges overlap (half-open). */
export function absencesOverlap(a: AbsenceInput | EmployeeAbsence, b: AbsenceInput | EmployeeAbsence): boolean {
  const datesIntersect = a.startDate <= b.endDate && b.startDate <= a.endDate
  return datesIntersect && rangesOverlap(dailyRange(a), dailyRange(b))
}

/**
 * Returns every problem with a proposed absence (empty array = valid). `today` is the earliest allowed date.
 * Employees cannot report an absence starting today (sudden absences are reported by phone); supervisors can.
 */
export function validateAbsence(
  data: SchedulingData,
  input: AbsenceInput,
  today: IsoDate,
  reporter: 'employee' | 'supervisor' = 'supervisor',
): AbsenceProblem[] {
  const problems: AbsenceProblem[] = []
  if (!data.employees.some((e) => e.id === input.employeeId)) problems.push({ code: 'unknown-employee' })
  if (!input.startDate || !input.endDate || input.endDate < input.startDate) {
    problems.push({ code: 'invalid-date-range' })
  } else if (input.startDate < today) {
    problems.push({ code: 'in-past' })
  } else if (reporter === 'employee' && input.startDate === today) {
    problems.push({ code: 'same-day-not-allowed' })
  }
  if (input.timeRange) {
    const { startMinutes, endMinutes } = input.timeRange
    const valid =
      Number.isInteger(startMinutes) && Number.isInteger(endMinutes) && startMinutes >= 0 && endMinutes <= MINUTES_PER_DAY && endMinutes > startMinutes
    if (!valid) problems.push({ code: 'invalid-time-range' })
  }
  if (!problems.some((p) => p.code === 'invalid-date-range' || p.code === 'invalid-time-range')) {
    const clash = data.absences.find((a) => a.employeeId === input.employeeId && absencesOverlap(a, input))
    if (clash) problems.push({ code: 'overlapping-absence', absenceId: clash.id })
  }
  return problems
}

/** Deterministic unique id: abs-new-1, abs-new-2, ... */
export function nextAbsenceId(absences: EmployeeAbsence[]): string {
  const used = new Set(absences.map((a) => a.id))
  let n = 1
  while (used.has(`abs-new-${n}`)) n++
  return `abs-new-${n}`
}

/** Whether an active appointment is blocked, even partially, by the absence. */
export function isAffectedBy(appointment: CleaningAppointment, absence: EmployeeAbsence): boolean {
  if (appointment.status === 'cancelled' || appointment.employeeId !== absence.employeeId) return false
  const blocked = absenceRangeOn(absence, appointment.date)
  return blocked !== null && rangesOverlap(appointment, blocked)
}

/** Active appointments of the absent employee that overlap the absence, in chronological order. */
export function findAffectedAppointments(appointments: CleaningAppointment[], absence: EmployeeAbsence): CleaningAppointment[] {
  return appointments
    .filter((a) => isAffectedBy(a, absence))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startMinutes - b.startMinutes)
}

/**
 * Recomputes `scheduled` / `needs-substitute` from the current absences, so adding and removing
 * absences always leaves consistent statuses (removing one absence keeps appointments flagged by another).
 * An appointment with pending requests keeps `replacement-requested` while it is still affected;
 * cancelled appointments are left untouched.
 */
export function syncAppointmentStatuses(appointments: CleaningAppointment[], absences: EmployeeAbsence[]): CleaningAppointment[] {
  return appointments.map((a) => {
    if (a.status === 'cancelled') return a
    const affected = absences.some((absence) => isAffectedBy(a, absence))
    if (affected) return a.status === 'scheduled' ? { ...a, status: 'needs-substitute' } : a
    return a.status === 'scheduled' ? a : { ...a, status: 'scheduled' }
  })
}
