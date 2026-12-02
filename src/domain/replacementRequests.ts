import { checkEmployeeAvailability } from './availability'
import type { DemoData } from './seedData'
import { findSubstitutes } from './substitutes'
import type { CleaningAppointment, ReplacementRequest, RequestCloseReason } from './types'

/*
 * Replacement request lifecycle. All functions are pure. A "case" is one round of requests for an
 * appointment (shared `caseId`); the current case is the one of the appointment's latest request.
 * The demo runs in a single browser, so there are no real multi-user concurrency guarantees:
 * "first valid acceptance wins" means the first accept action processed by the reducer.
 */

export type AcceptanceProblem =
  | 'request-not-found'
  | 'already-accepted'
  | 'filled'
  | 'closed'
  | 'appointment-changed'
  | 'unavailable'

export type CaseState = 'pending' | 'unresolved' | 'resolved'

const OPEN_STATUSES: CleaningAppointment['status'][] = ['needs-substitute', 'replacement-requested']

export function requestsOf(requests: ReplacementRequest[], appointmentId: string): ReplacementRequest[] {
  return requests.filter((r) => r.appointmentId === appointmentId)
}

/** Requests of the latest case of the appointment, in creation order. */
export function currentCase(requests: ReplacementRequest[], appointmentId: string): ReplacementRequest[] {
  const all = requestsOf(requests, appointmentId)
  const last = all[all.length - 1]
  return last ? all.filter((r) => r.caseId === last.caseId) : []
}

/** A case is closed once a substitute accepted or it was closed as a whole (not by a single failed request). */
export function isCaseClosed(caseRequests: ReplacementRequest[]): boolean {
  return caseRequests.some((r) => r.status === 'accepted' || (r.closeReason !== undefined && r.closeReason !== 'unavailable'))
}

export function pendingRequests(requests: ReplacementRequest[], appointmentId: string): ReplacementRequest[] {
  return requests.filter((r) => r.appointmentId === appointmentId && r.status === 'pending')
}

/** Eligible candidates for new requests: currently suitable, not pending and not declined in the open case. */
export function retryCandidateIds(data: DemoData, appointment: CleaningAppointment): string[] {
  const caseRequests = currentCase(data.replacementRequests, appointment.id)
  const open = caseRequests.length > 0 && !isCaseClosed(caseRequests)
  const excluded = new Set(
    caseRequests.filter((r) => r.status === 'pending' || (open && r.status === 'declined')).map((r) => r.candidateEmployeeId),
  )
  return findSubstitutes(data, appointment)
    .candidates.map((c) => c.employee.id)
    .filter((id) => !excluded.has(id))
}

/** Adds requests for every eligible candidate (never duplicating a pending one). Statuses are settled afterwards. */
export function createRequests(data: DemoData, appointment: CleaningAppointment, now: string): DemoData {
  const ids = retryCandidateIds(data, appointment)
  if (ids.length === 0) return data
  const existing = requestsOf(data.replacementRequests, appointment.id)
  const caseRequests = currentCase(data.replacementRequests, appointment.id)
  const reuseCase = caseRequests.length > 0 && !isCaseClosed(caseRequests)
  const caseCount = new Set(existing.map((r) => r.caseId)).size
  const caseId = reuseCase ? (caseRequests[0]?.caseId ?? '') : `case-${appointment.id}-${caseCount + 1}`
  const created: ReplacementRequest[] = ids.map((candidateEmployeeId, i) => ({
    id: `req-${data.replacementRequests.length + i + 1}`,
    caseId,
    appointmentId: appointment.id,
    candidateEmployeeId,
    originalEmployeeId: appointment.employeeId,
    status: 'pending',
    createdAt: now,
  }))
  return settleStatuses({ ...data, replacementRequests: [...data.replacementRequests, ...created] })
}

/** Open appointments show `replacement-requested` while a request is pending, otherwise `needs-substitute`. */
export function settleStatuses(data: DemoData): DemoData {
  let changed = false
  const appointments = data.appointments.map((a): CleaningAppointment => {
    if (!OPEN_STATUSES.includes(a.status)) return a
    const status = pendingRequests(data.replacementRequests, a.id).length > 0 ? 'replacement-requested' : 'needs-substitute'
    if (status === a.status) return a
    changed = true
    return { ...a, status }
  })
  return changed ? { ...data, appointments } : data
}

/** Closes the current case: pending requests get a terminal status, other requests just record the reason. */
export function closeCase(data: DemoData, appointmentId: string, reason: RequestCloseReason, now: string): DemoData {
  const caseRequests = currentCase(data.replacementRequests, appointmentId)
  const open = caseRequests.length > 0 && !caseRequests.some((r) => r.status === 'accepted')
  if (!open || isCaseClosed(caseRequests)) return data
  const ids = new Set(caseRequests.map((r) => r.id))
  const replacementRequests = data.replacementRequests.map((r): ReplacementRequest => {
    if (!ids.has(r.id)) return r
    if (r.status === 'pending') {
      return { ...r, status: reason === 'substitute-confirmed' ? 'filled' : 'cancelled', closeReason: reason, respondedAt: now }
    }
    return r.closeReason ? r : { ...r, closeReason: reason }
  })
  return settleStatuses({ ...data, replacementRequests })
}

/** Why a request cannot be accepted right now (null = it can). Used for both feedback and the reducer. */
export function evaluateAcceptance(data: DemoData, requestId: string): AcceptanceProblem | null {
  const request = data.replacementRequests.find((r) => r.id === requestId)
  if (!request) return 'request-not-found'
  if (request.status === 'accepted') return 'already-accepted'
  if (request.status === 'filled') return 'filled'
  if (request.status === 'cancelled' || request.status === 'expired') {
    return request.closeReason === 'appointment-changed' || request.closeReason === 'appointment-cancelled'
      ? 'appointment-changed'
      : 'closed'
  }
  if (request.closeReason === 'substitute-confirmed') return 'filled'
  if (request.closeReason === 'appointment-changed' || request.closeReason === 'appointment-cancelled') return 'appointment-changed'
  if (request.closeReason) return 'closed'

  const caseRequests = currentCase(data.replacementRequests, request.appointmentId)
  if (caseRequests[0]?.caseId !== request.caseId) return 'closed'
  if (caseRequests.some((r) => r.status === 'accepted')) return 'filled'
  if (isCaseClosed(caseRequests)) return 'closed'

  const appointment = data.appointments.find((a) => a.id === request.appointmentId)
  if (!appointment || !OPEN_STATUSES.includes(appointment.status) || appointment.employeeId !== request.originalEmployeeId) {
    return 'appointment-changed'
  }
  const reasons = checkEmployeeAvailability(
    data,
    {
      customerId: appointment.customerId,
      employeeId: request.candidateEmployeeId,
      date: appointment.date,
      startMinutes: appointment.startMinutes,
      endMinutes: appointment.endMinutes,
    },
    { ignoreAppointmentId: appointment.id },
  )
  return reasons.length > 0 ? 'unavailable' : null
}

/** A declined request may be reconsidered while its case is open; availability is checked on acceptance. */
export function canReconsider(data: DemoData, request: ReplacementRequest): boolean {
  if (request.status !== 'declined') return false
  const problem = evaluateAcceptance(data, request.id)
  return problem === null || problem === 'unavailable'
}

/** Status shown to the employee: a declined request whose case was closed without a substitute counts as cancelled. */
export function displayStatus(request: ReplacementRequest): ReplacementRequest['status'] {
  const closedWithoutSubstitute =
    request.closeReason !== undefined && request.closeReason !== 'unavailable' && request.closeReason !== 'substitute-confirmed'
  return request.status === 'declined' && closedWithoutSubstitute ? 'cancelled' : request.status
}

/** One request per employee and appointment (the latest case wins); older rounds stay in storage as history. */
export function latestRequestPerAppointment(requests: ReplacementRequest[]): ReplacementRequest[] {
  const latest = new Map<string, ReplacementRequest>()
  for (const r of requests) latest.set(`${r.appointmentId}|${r.candidateEmployeeId}`, r)
  return requests.filter((r) => latest.get(`${r.appointmentId}|${r.candidateEmployeeId}`) === r)
}

/**
 * Accepts a pending or declined request. On success the appointment is reassigned and all competing
 * requests of the case are closed in this single step. If the candidate is no longer available the
 * pending request expires; other problems leave the data untouched.
 */
export function acceptRequest(data: DemoData, requestId: string, now: string): DemoData {
  const problem = evaluateAcceptance(data, requestId)
  const request = data.replacementRequests.find((r) => r.id === requestId)
  if (!request) return data
  if (problem === 'unavailable' && request.status === 'pending') {
    const replacementRequests = data.replacementRequests.map((r): ReplacementRequest =>
      r.id === requestId ? { ...r, status: 'expired', closeReason: 'unavailable', respondedAt: now } : r,
    )
    return settleStatuses({ ...data, replacementRequests })
  }
  if (problem !== null) return data
  const replacementRequests = data.replacementRequests.map((r): ReplacementRequest => {
    if (r.id === requestId) return { ...r, status: 'accepted', respondedAt: now }
    if (r.appointmentId === request.appointmentId && r.caseId === request.caseId && r.status === 'pending') {
      return { ...r, status: 'filled', closeReason: 'substitute-confirmed', respondedAt: now }
    }
    return r
  })
  const appointments = data.appointments.map((a): CleaningAppointment =>
    a.id === request.appointmentId ? { ...a, employeeId: request.candidateEmployeeId, status: 'scheduled' } : a,
  )
  return { ...data, appointments, replacementRequests }
}

export function declineRequest(data: DemoData, requestId: string, now: string): DemoData {
  const request = data.replacementRequests.find((r) => r.id === requestId)
  if (!request || request.status !== 'pending' || request.closeReason) return data
  const replacementRequests = data.replacementRequests.map((r): ReplacementRequest =>
    r.id === requestId ? { ...r, status: 'declined', respondedAt: now } : r,
  )
  return settleStatuses({ ...data, replacementRequests })
}

/** Supervisor-facing state of an appointment's replacement case, or null when it has none to show. */
export function caseStateOf(data: DemoData, appointment: CleaningAppointment): CaseState | null {
  if (appointment.status === 'replacement-requested') return 'pending'
  if (appointment.status === 'needs-substitute') return 'unresolved'
  if (appointment.status === 'cancelled') return null
  const caseRequests = currentCase(data.replacementRequests, appointment.id)
  const accepted = caseRequests.find((r) => r.status === 'accepted')
  return accepted && accepted.candidateEmployeeId === appointment.employeeId ? 'resolved' : null
}
