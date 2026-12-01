import { weekdayOf } from './dates'
import type { BreakRules } from './breakRules'
import type { DemoData } from './seedData'
import { DEFAULT_TRAVEL_RULES, travelBufferMinutes } from './travelRules'
import type { TravelRules } from './travelRules'
import type {
  AbsenceCategory,
  CleaningAppointment,
  Employee,
  EmployeeAbsence,
  IsoDate,
  Minutes,
  TimeRange,
} from './types'

/*
 * Single source of truth for scheduling rules. All functions are pure and return structured
 * reasons (never user-facing text) so the UI can translate them and later phases
 * (substitute matching, request acceptance) can reuse the same checks.
 */

export const MIN_APPOINTMENT_MINUTES = 30
const MINUTES_PER_DAY = 24 * 60

/** The part of the data the rules need. */
export type SchedulingData = Pick<DemoData, 'employees' | 'customers' | 'appointments' | 'absences'>

export interface AppointmentProposal extends TimeRange {
  customerId: string
  employeeId: string
  date: IsoDate
}

export type TravelDirection = 'before' | 'after'

export type UnavailableReason =
  | { code: 'unknown-customer' }
  | { code: 'unknown-employee' }
  | { code: 'invalid-time-range' }
  | { code: 'too-short'; minimumMinutes: Minutes }
  | { code: 'day-off' }
  | { code: 'outside-working-hours'; workingHours: TimeRange }
  | { code: 'absence'; absenceId: string; category: AbsenceCategory; fullDay: boolean }
  | { code: 'overlap'; appointmentId: string }
  | {
      code: 'insufficient-travel'
      appointmentId: string
      direction: TravelDirection
      requiredMinutes: Minutes
      /** Longest continuous free stretch between the two appointments (absences excluded). */
      availableMinutes: Minutes
    }

export interface AvailabilityOptions {
  /** Ignore this appointment, e.g. when re-validating an existing one. */
  ignoreAppointmentId?: string
  travelRules?: TravelRules
  /** Used by checkBreakWarnings only; breaks never block availability. */
  breakRules?: BreakRules
}

/** Half-open interval overlap: ranges that merely touch do not overlap. */
export function rangesOverlap(a: TimeRange, b: TimeRange): boolean {
  return a.startMinutes < b.endMinutes && b.startMinutes < a.endMinutes
}

export function validateTimeRange(range: TimeRange): UnavailableReason | null {
  const { startMinutes, endMinutes } = range
  const valid =
    Number.isInteger(startMinutes) &&
    Number.isInteger(endMinutes) &&
    startMinutes >= 0 &&
    endMinutes <= MINUTES_PER_DAY &&
    endMinutes > startMinutes
  if (!valid) return { code: 'invalid-time-range' }
  if (endMinutes - startMinutes < MIN_APPOINTMENT_MINUTES) {
    return { code: 'too-short', minimumMinutes: MIN_APPOINTMENT_MINUTES }
  }
  return null
}

export function workingHoursOn(employee: Employee, date: IsoDate): TimeRange | null {
  const weekday = weekdayOf(date)
  const entry = employee.workingHours.find((h) => h.weekday === weekday)
  return entry ? { startMinutes: entry.startMinutes, endMinutes: entry.endMinutes } : null
}

/**
 * The blocked time of an absence on a given date, or null when it does not apply.
 * Absences without a time range block whole days; a time range applies to every day of the absence.
 */
export function absenceRangeOn(absence: EmployeeAbsence, date: IsoDate): TimeRange | null {
  if (date < absence.startDate || date > absence.endDate) return null
  return absence.timeRange ?? { startMinutes: 0, endMinutes: MINUTES_PER_DAY }
}

export function activeAppointmentsOf(
  appointments: CleaningAppointment[],
  employeeId: string,
  date: IsoDate,
  ignoreAppointmentId?: string,
): CleaningAppointment[] {
  return appointments
    .filter(
      (a) =>
        a.employeeId === employeeId &&
        a.date === date &&
        a.status !== 'cancelled' &&
        a.id !== ignoreAppointmentId,
    )
    .sort((a, b) => a.startMinutes - b.startMinutes)
}

/** Longest continuous stretch of `gap` that is not covered by any blocked range. */
function longestFreeStretch(gap: TimeRange, blocked: TimeRange[]): Minutes {
  let longest = 0
  let cursor = gap.startMinutes
  const relevant = blocked
    .filter((b) => rangesOverlap(b, gap))
    .sort((a, b) => a.startMinutes - b.startMinutes)
  for (const b of relevant) {
    longest = Math.max(longest, Math.min(b.startMinutes, gap.endMinutes) - cursor)
    cursor = Math.max(cursor, b.endMinutes)
  }
  return Math.max(longest, gap.endMinutes - cursor)
}

/**
 * Checks whether the employee can take the proposed appointment and returns every reason why not
 * (empty array = available). Travel buffers apply only between appointments on the same day, never
 * before the first or after the last one, and travel needs one continuous free stretch that does
 * not overlap an absence. The recommended lunch period never restricts availability (see breakWarnings.ts).
 */
export function checkEmployeeAvailability(
  data: SchedulingData,
  proposal: AppointmentProposal,
  options: AvailabilityOptions = {},
): UnavailableReason[] {
  const { travelRules = DEFAULT_TRAVEL_RULES, ignoreAppointmentId } = options
  const employee = data.employees.find((e) => e.id === proposal.employeeId)
  const customer = data.customers.find((c) => c.id === proposal.customerId)
  const reasons: UnavailableReason[] = []
  if (!employee) reasons.push({ code: 'unknown-employee' })
  if (!customer) reasons.push({ code: 'unknown-customer' })
  const rangeProblem = validateTimeRange(proposal)
  if (rangeProblem) reasons.push(rangeProblem)
  if (!employee || !customer || rangeProblem) return reasons

  const hours = workingHoursOn(employee, proposal.date)
  if (!hours) {
    reasons.push({ code: 'day-off' })
  } else if (proposal.startMinutes < hours.startMinutes || proposal.endMinutes > hours.endMinutes) {
    reasons.push({ code: 'outside-working-hours', workingHours: hours })
  }

  const absences = data.absences.filter((a) => a.employeeId === employee.id)
  const absenceRanges: TimeRange[] = []
  for (const absence of absences) {
    const range = absenceRangeOn(absence, proposal.date)
    if (!range) continue
    absenceRanges.push(range)
    if (rangesOverlap(proposal, range)) {
      reasons.push({
        code: 'absence',
        absenceId: absence.id,
        category: absence.category,
        fullDay: !absence.timeRange,
      })
    }
  }

  const others = activeAppointmentsOf(data.appointments, employee.id, proposal.date, ignoreAppointmentId)
  for (const other of others) {
    if (rangesOverlap(proposal, other)) {
      reasons.push({ code: 'overlap', appointmentId: other.id })
      continue
    }
    const otherCustomer = data.customers.find((c) => c.id === other.customerId)
    if (!otherCustomer) continue
    const before = other.endMinutes <= proposal.startMinutes
    const required = before
      ? travelBufferMinutes(otherCustomer, customer, travelRules)
      : travelBufferMinutes(customer, otherCustomer, travelRules)
    const gap: TimeRange = before
      ? { startMinutes: other.endMinutes, endMinutes: proposal.startMinutes }
      : { startMinutes: proposal.endMinutes, endMinutes: other.startMinutes }
    const available = longestFreeStretch(gap, absenceRanges)
    if (available < required) {
      reasons.push({
        code: 'insufficient-travel',
        appointmentId: other.id,
        direction: before ? 'before' : 'after',
        requiredMinutes: required,
        availableMinutes: available,
      })
    }
  }
  return reasons
}

export interface EmployeeAvailability {
  employee: Employee
  reasons: UnavailableReason[]
}

/** Availability of every employee for the same proposal (the proposal's own employee is ignored). */
export function checkAllEmployees(
  data: SchedulingData,
  proposal: Omit<AppointmentProposal, 'employeeId'>,
  options?: AvailabilityOptions,
): EmployeeAvailability[] {
  return data.employees.map((employee) => ({
    employee,
    reasons: checkEmployeeAvailability(data, { ...proposal, employeeId: employee.id }, options),
  }))
}

/** Orders employees with the available ones first; the original order is kept within each group. */
export function orderByAvailability<T extends { id: string }>(employees: T[], results: { employee: { id: string }; reasons: unknown[] }[]): T[] {
  if (results.length === 0) return employees
  const free = (id: string) => results.find((r) => r.employee.id === id)?.reasons.length === 0
  return [...employees.filter((e) => free(e.id)), ...employees.filter((e) => !free(e.id))]
}
