import { absenceRangeOn, activeAppointmentsOf, workingHoursOn } from './availability'
import type { AppointmentProposal, AvailabilityOptions, SchedulingData } from './availability'
import { DEFAULT_BREAK_RULES } from './breakRules'
import { DEFAULT_TRAVEL_RULES, travelBufferMinutes } from './travelRules'
import type { Minutes, TimeRange } from './types'

/** Non-blocking reminders. Never a reason to reject an appointment. */
export type BreakWarning =
  | { code: 'long-continuous-work'; workMinutes: Minutes; maxMinutes: Minutes; minBreakMinutes: Minutes }

interface Slot extends TimeRange {
  customerId: string
  isProposal: boolean
}

/**
 * Break reminder for a proposed appointment.
 *
 * long-continuous-work: the chain of work containing the appointment spans more than the maximum.
 * The chain is measured from the first active appointment of the chain (not the shift start). Required
 * travel counts as work. A free gap only ends a chain if it is at least the minimum break long once the
 * required travel has been subtracted; shorter gaps do not reset the counter.
 *
 * Call this for proposals that pass checkEmployeeAvailability; days off and full-day absences yield none.
 */
export function checkBreakWarnings(
  data: SchedulingData,
  proposal: AppointmentProposal,
  options: AvailabilityOptions = {},
): BreakWarning[] {
  const { travelRules = DEFAULT_TRAVEL_RULES, ignoreAppointmentId, breakRules = DEFAULT_BREAK_RULES } = options
  const employee = data.employees.find((e) => e.id === proposal.employeeId)
  if (!employee || !workingHoursOn(employee, proposal.date)) return []
  const fullDayAbsence = data.absences.some(
    (a) => a.employeeId === employee.id && !a.timeRange && absenceRangeOn(a, proposal.date),
  )
  if (fullDayAbsence) return []

  const slots: Slot[] = [
    ...activeAppointmentsOf(data.appointments, employee.id, proposal.date, ignoreAppointmentId).map((a) => ({
      startMinutes: a.startMinutes,
      endMinutes: a.endMinutes,
      customerId: a.customerId,
      isProposal: false,
    })),
    {
      startMinutes: proposal.startMinutes,
      endMinutes: proposal.endMinutes,
      customerId: proposal.customerId,
      isProposal: true,
    },
  ].sort((a, b) => a.startMinutes - b.startMinutes)

  const travel = (from: Slot, to: Slot): Minutes => {
    const a = data.customers.find((c) => c.id === from.customerId)
    const b = data.customers.find((c) => c.id === to.customerId)
    return a && b ? travelBufferMinutes(a, b, travelRules) : 0
  }

  const index = slots.findIndex((s) => s.isProposal)
  const warnings: BreakWarning[] = []

  // Walk outwards from the proposal while the gaps are too short to count as a break.
  const continues = (earlier: Slot, later: Slot) =>
    later.startMinutes - earlier.endMinutes - travel(earlier, later) < breakRules.minBreakMinutes
  let first = index
  while (first > 0 && continues(slots[first - 1]!, slots[first]!)) first--
  let last = index
  while (last < slots.length - 1 && continues(slots[last]!, slots[last + 1]!)) last++
  const workMinutes = slots[last]!.endMinutes - slots[first]!.startMinutes
  if (workMinutes > breakRules.maxContinuousWorkMinutes) {
    warnings.push({
      code: 'long-continuous-work',
      workMinutes,
      maxMinutes: breakRules.maxContinuousWorkMinutes,
      minBreakMinutes: breakRules.minBreakMinutes,
    })
  }

  return warnings
}
