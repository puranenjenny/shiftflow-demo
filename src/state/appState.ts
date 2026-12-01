import type { DemoData } from '../domain/seedData'
import { createSeedData } from '../domain/seedData'
import { startOfWeek, toIsoDate } from '../domain/dates'
import type { IsoDate, CleaningAppointment, EmployeeAbsence } from '../domain/types'
import { syncAppointmentStatuses, validateAbsence } from '../domain/absences'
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
  | { type: 'add-absence'; absence: EmployeeAbsence; today: IsoDate }
  | { type: 'remove-absence'; absenceId: string }

export type AppAction =
  | { type: 'set-role'; role: Role }
  | { type: 'select-employee'; employeeId: string }
  | { type: 'reset-demo'; today: string }
  | AppointmentAction
  | AbsenceAction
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
      return replaceAppointment(state, { ...current, ...action.changes })
    }
    case 'cancel-appointment': {
      const current = state.data.appointments.find((a) => a.id === action.appointmentId)
      if (!current || current.status === 'cancelled') return state
      return replaceAppointment(state, { ...current, status: 'cancelled' })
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
      if (duplicate || validateAbsence(state.data, input, today).length > 0) return state // safety net: the UI validates first
      return withAbsences(state, [...state.data.absences, absence])
    }
    case 'remove-absence': {
      if (!state.data.absences.some((a) => a.id === action.absenceId)) return state
      return withAbsences(state, state.data.absences.filter((a) => a.id !== action.absenceId))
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