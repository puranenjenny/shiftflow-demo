import type { DemoData } from '../domain/seedData'
import { createSeedData } from '../domain/seedData'
import { startOfWeek, toIsoDate } from '../domain/dates'
import type { IsoDate, CleaningAppointment, EmployeeAbsence } from '../domain/types'
import { syncAppointmentStatuses, validateAbsence } from '../domain/absences'
import { acceptRequest, closeCase, createRequests, declineRequest, settleStatuses } from '../domain/replacementRequests'
import { checkEmployeeAvailability } from '../domain/availability'
import type { AppointmentProposal } from '../domain/availability'

export type Role = 'supervisor' | 'employee'

export type Notice = 'week-refreshed' | 'storage-recovered' | 'storage-outdated'

export interface AppState {
  data: DemoData
  /** Monday of the week the demo data was generated for. */
  weekStart: IsoDate
  role: Role
  selectedEmployeeId: string
  /** One-off message for the user; never persisted. */
  notice: Notice | null
}

export type AppointmentAction =
  | { type: 'create-appointment'; appointment: CleaningAppointment }
  | { type: 'update-appointment'; appointmentId: string; changes: AppointmentProposal }
  | { type: 'cancel-appointment'; appointmentId: string }
  | { type: 'delete-appointment'; appointmentId: string }

export type AbsenceAction =
  | { type: 'add-absence'; absence: EmployeeAbsence; today: IsoDate; now?: string }
  | { type: 'remove-absence'; absenceId: string; now?: string }

export type RequestAction =
  | { type: 'accept-request'; requestId: string; now: string }
  | { type: 'decline-request'; requestId: string; now: string }
  | { type: 'cancel-requests'; appointmentId: string; now: string }
  | { type: 'retry-requests'; appointmentId: string; now: string }

export type AppAction =
  | { type: 'set-role'; role: Role }
  | { type: 'select-employee'; employeeId: string }
  | { type: 'reset-demo'; today: string }
  | AppointmentAction
  | AbsenceAction
  | RequestAction
  | { type: 'dismiss-notice' }

export function createInitialState(today: string = toIsoDate(new Date())): AppState {
  const data = createSeedData(today)
  return {
    data,
    weekStart: startOfWeek(today),
    role: 'supervisor',
    selectedEmployeeId: data.employees[0]?.id ?? '',
    notice: null,
  }
}

function replaceAppointment(state: AppState, updated: CleaningAppointment): AppState {
  const appointments = state.data.appointments.map((a) => (a.id === updated.id ? updated : a))
  return { ...state, data: { ...state.data, appointments } }
}

/** Replaces the absences and re-evaluates which appointments need a substitute. */
function withAbsences(state: AppState, absences: EmployeeAbsence[]): AppState {
  const appointments = syncAppointmentStatuses(state.data.appointments, absences)
  return { ...state, data: { ...state.data, absences, appointments } }
}

function withData(state: AppState, data: DemoData): AppState {
  return data === state.data ? state : { ...state, data }
}

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'set-role':
      return { ...state, role: action.role }
    case 'select-employee':
      return { ...state, selectedEmployeeId: action.employeeId }
    case 'reset-demo':
      return createInitialState(action.today)
    case 'create-appointment': {
      const { id, customerId, employeeId, date, startMinutes, endMinutes } = action.appointment
      const duplicate = state.data.appointments.some((a) => a.id === id)
      const reasons = checkEmployeeAvailability(state.data, { customerId, employeeId, date, startMinutes, endMinutes })
      if (duplicate || reasons.length > 0) return state // safety net: the UI validates first
      return { ...state, data: { ...state.data, appointments: [...state.data.appointments, action.appointment] } }
    }
    case 'update-appointment': {
      const current = state.data.appointments.find((a) => a.id === action.appointmentId)
      if (!current || current.status === 'cancelled') return state
      const reasons = checkEmployeeAvailability(state.data, action.changes, { ignoreAppointmentId: current.id })
      if (reasons.length > 0) return state
      // Any edit makes open substitute requests outdated; the status is then re-evaluated from the absences.
      const closed = closeCase(state.data, current.id, 'appointment-changed', new Date().toISOString())
      const reopened: CleaningAppointment = {
        ...current,
        ...action.changes,
        status: current.status === 'scheduled' ? 'scheduled' : 'needs-substitute',
      }
      const [synced] = syncAppointmentStatuses([reopened], closed.absences)
      const next = replaceAppointment({ ...state, data: closed }, synced ?? reopened)
      return { ...next, data: settleStatuses(next.data) }
    }
    case 'cancel-appointment': {
      const current = state.data.appointments.find((a) => a.id === action.appointmentId)
      if (!current || current.status === 'cancelled') return state
      const closed = closeCase(state.data, current.id, 'appointment-cancelled', new Date().toISOString())
      return replaceAppointment({ ...state, data: closed }, { ...current, status: 'cancelled' })
    }
    case 'delete-appointment': {
      const current = state.data.appointments.find((a) => a.id === action.appointmentId)
      if (!current || current.status !== 'cancelled') return state // only cancelled appointments can be removed
      return { ...state, data: { ...state.data, appointments: state.data.appointments.filter((a) => a.id !== current.id) } }
    }
    case 'add-absence': {
      const { absence, today } = action
      const { id, ...input } = absence
      const duplicate = state.data.absences.some((a) => a.id === id)
      if (duplicate || validateAbsence(state.data, input, today, state.role).length > 0) return state // the active role decides whether same-day absences are allowed
      const now = action.now ?? today
      const before = withAbsences(state, [...state.data.absences, absence])
      // Only appointments that just became affected get automatic requests; existing cases are never silently retried.
      const newlyAffected = before.data.appointments.filter(
        (a) => a.status === 'needs-substitute' && state.data.appointments.find((o) => o.id === a.id)?.status === 'scheduled',
      )
      const data = newlyAffected.reduce((acc, a) => createRequests(acc, a, now), before.data)
      return withData(before, data)
    }
    case 'remove-absence': {
      if (!state.data.absences.some((a) => a.id === action.absenceId)) return state
      const now = action.now ?? new Date().toISOString()
      const next = withAbsences(state, state.data.absences.filter((a) => a.id !== action.absenceId))
      // Appointments no longer affected by any remaining absence leave their replacement case; confirmed substitutes stay.
      const released = state.data.appointments.filter(
        (o) => o.status !== 'scheduled' && next.data.appointments.find((a) => a.id === o.id)?.status === 'scheduled',
      )
      const data = released.reduce((acc, a) => closeCase(acc, a.id, 'absence-removed', now), next.data)
      return withData(next, data)
    }
    case 'accept-request':
      return withData(state, acceptRequest(state.data, action.requestId, action.now))
    case 'decline-request':
      return withData(state, declineRequest(state.data, action.requestId, action.now))
    case 'cancel-requests': {
      const appointment = state.data.appointments.find((a) => a.id === action.appointmentId)
      if (!appointment || appointment.status !== 'replacement-requested') return state
      return withData(state, closeCase(state.data, appointment.id, 'supervisor-cancelled', action.now))
    }
    case 'retry-requests': {
      const appointment = state.data.appointments.find((a) => a.id === action.appointmentId)
      if (!appointment || appointment.status !== 'needs-substitute') return state
      return withData(state, createRequests(state.data, appointment, action.now))
    }
    case 'dismiss-notice':
      return { ...state, notice: null }
  }
}

export type StoredLoad = { status: 'missing' } | { status: 'invalid' } | { status: 'outdated' } | { status: 'ok'; state: AppState }

/**
 * Decides which state the app starts with: saved state of the current week is kept,
 * anything stale, missing or corrupt is replaced by fresh demo data for the current week.
 */
export function resolveInitialState(loaded: StoredLoad, today: IsoDate): AppState {
  if (loaded.status === 'missing') return createInitialState(today)
  if (loaded.status === 'outdated') return { ...createInitialState(today), notice: 'storage-outdated' }
  if (loaded.status === 'invalid') return { ...createInitialState(today), notice: 'storage-recovered' }
  if (loaded.state.weekStart !== startOfWeek(today)) {
    return { ...createInitialState(today), notice: 'week-refreshed' }
  }
  return loaded.state
}