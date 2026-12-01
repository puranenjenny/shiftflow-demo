import { addDays, startOfWeek } from './dates'
import { absenceRangeOn, activeAppointmentsOf, checkEmployeeAvailability, rangesOverlap, workingHoursOn } from './availability'
import type { EmployeeAvailability, SchedulingData } from './availability'
import { checkBreakWarnings } from './breakWarnings'
import type { BreakWarning } from './breakWarnings'
import { DEFAULT_TRAVEL_RULES, travelBufferMinutes } from './travelRules'
import type { CleaningAppointment, Employee, IsoDate, Minutes, TimeRange } from './types'

/** The part of an appointment that determines workload and travel. */
export type AppointmentSlot = Pick<CleaningAppointment, 'customerId' | 'date' | 'startMinutes' | 'endMinutes'>

export interface RankedEmployee {
  employee: Employee
  /** Scheduled active appointment minutes / available working minutes, as whole percent. */
  dailyLoadPercent: number
  weeklyLoadPercent: number
  /** Travel buffers needed between the employee's neighbouring appointments and this one. */
  travelMinutes: Minutes
}

export interface SubstituteCandidate extends RankedEmployee {
  warnings: BreakWarning[]
}

/** Ranking: relative daily load, relative weekly load, required travel, then name. */
function compareRanking(a: RankedEmployee, b: RankedEmployee): number {
  return (
    a.dailyLoadPercent - b.dailyLoadPercent ||
    a.weeklyLoadPercent - b.weeklyLoadPercent ||
    a.travelMinutes - b.travelMinutes ||
    a.employee.name.localeCompare(b.employee.name, 'fi')
  )
}

export interface SubstituteSearch {
  /** Ranked best first. */
  candidates: SubstituteCandidate[]
  /** Employees on a scheduled day off (and not absent): never matched automatically, shown as manual options. */
  dayOff: EmployeeAvailability[]
  /** Every other employee who cannot take the appointment, with the structured reasons. */
  unavailable: EmployeeAvailability[]
}

/** Working minutes of the day that are not covered by an absence. */
function availableWorkingMinutes(data: SchedulingData, employee: Employee, date: IsoDate): Minutes {
  const hours = workingHoursOn(employee, date)
  if (!hours) return 0
  const blocked: TimeRange[] = data.absences
    .filter((a) => a.employeeId === employee.id)
    .flatMap((a) => {
      const range = absenceRangeOn(a, date)
      return range && rangesOverlap(range, hours)
        ? [{ startMinutes: Math.max(range.startMinutes, hours.startMinutes), endMinutes: Math.min(range.endMinutes, hours.endMinutes) }]
        : []
    })
    .sort((a, b) => a.startMinutes - b.startMinutes)
  let covered = 0
  let cursor = hours.startMinutes
  for (const b of blocked) {
    const from = Math.max(b.startMinutes, cursor)
    if (b.endMinutes > from) covered += b.endMinutes - from
    cursor = Math.max(cursor, b.endMinutes)
  }
  return hours.endMinutes - hours.startMinutes - covered
}

function scheduledMinutes(data: SchedulingData, employeeId: string, date: IsoDate): Minutes {
  return activeAppointmentsOf(data.appointments, employeeId, date).reduce((sum, a) => sum + (a.endMinutes - a.startMinutes), 0)
}

function loadPercent(scheduled: Minutes, available: Minutes): number {
  return available > 0 ? Math.round((scheduled / available) * 100) : 100
}

/** Relative workload of one employee on a date and over that date's Monday–Sunday week. */
export function workloadOf(data: SchedulingData, employee: Employee, date: IsoDate) {
  const monday = startOfWeek(date)
  let weekScheduled = 0
  let weekAvailable = 0
  for (let i = 0; i < 7; i++) {
    const day = addDays(monday, i)
    weekScheduled += scheduledMinutes(data, employee.id, day)
    weekAvailable += availableWorkingMinutes(data, employee, day)
  }
  return {
    dailyLoadPercent: loadPercent(scheduledMinutes(data, employee.id, date), availableWorkingMinutes(data, employee, date)),
    weeklyLoadPercent: loadPercent(weekScheduled, weekAvailable),
  }
}

/** Required travel between the employee's previous/next appointment on the day and the proposal. */
function travelNeeded(data: SchedulingData, employee: Employee, appointment: AppointmentSlot): Minutes {
  const customer = data.customers.find((c) => c.id === appointment.customerId)
  if (!customer) return 0
  const day = activeAppointmentsOf(data.appointments, employee.id, appointment.date)
  const previous = day.filter((a) => a.endMinutes <= appointment.startMinutes).pop()
  const next = day.find((a) => a.startMinutes >= appointment.endMinutes)
  const buffer = (other: CleaningAppointment | undefined, toOther: boolean) => {
    const otherCustomer = other && data.customers.find((c) => c.id === other.customerId)
    if (!otherCustomer) return 0
    return toOther
      ? travelBufferMinutes(customer, otherCustomer, DEFAULT_TRAVEL_RULES)
      : travelBufferMinutes(otherCustomer, customer, DEFAULT_TRAVEL_RULES)
  }
  return buffer(previous, false) + buffer(next, true)
}

/**
 * Finds and ranks substitutes for an appointment. Always computed from the current data, so a result is
 * never stale. Uses the same availability and break-warning rules as appointment creation. Ranking:
 * relative daily load, relative weekly load, required travel, then name.
 */
export function findSubstitutes(data: SchedulingData, appointment: CleaningAppointment): SubstituteSearch {
  const candidates: SubstituteCandidate[] = []
  const dayOff: EmployeeAvailability[] = []
  const unavailable: EmployeeAvailability[] = []
  const { customerId, date, startMinutes, endMinutes } = appointment
  for (const employee of data.employees) {
    if (employee.id === appointment.employeeId) continue
    const proposal = { customerId, date, startMinutes, endMinutes, employeeId: employee.id }
    const reasons = checkEmployeeAvailability(data, proposal)
    if (reasons.length > 0) {
      const onlyDayOff = reasons.some((r) => r.code === 'day-off') && !reasons.some((r) => r.code === 'absence')
      ;(onlyDayOff ? dayOff : unavailable).push({ employee, reasons })
      continue
    }
    candidates.push({
      employee,
      ...workloadOf(data, employee, date),
      travelMinutes: travelNeeded(data, employee, appointment),
      warnings: checkBreakWarnings(data, proposal),
    })
  }
  candidates.sort(compareRanking)
  return { candidates, dayOff, unavailable }
}

/** Available employees for a proposed appointment, ranked with the same rules as substitute matching. */
export function rankAvailableEmployees(data: SchedulingData, slot: AppointmentSlot, employees: Employee[]): RankedEmployee[] {
  return employees
    .map((employee) => ({ employee, ...workloadOf(data, employee, slot.date), travelMinutes: travelNeeded(data, employee, slot) }))
    .sort(compareRanking)
}
