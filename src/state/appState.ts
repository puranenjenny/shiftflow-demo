import type { DemoData } from '../domain/seedData'
import { createSeedData } from '../domain/seedData'
import { startOfWeek, toIsoDate } from '../domain/dates'
import type { IsoDate } from '../domain/types'

export type Role = 'supervisor' | 'employee'

export type Notice = 'week-refreshed' | 'storage-recovered'

export interface AppState {
  data: DemoData
  /** Monday of the week the demo data was generated for. */
  weekStart: IsoDate
  role: Role
  selectedEmployeeId: string
  /** One-off message for the user; never persisted. */
  notice: Notice | null
}

export type AppAction =
  | { type: 'set-role'; role: Role }
  | { type: 'select-employee'; employeeId: string }
  | { type: 'reset-demo'; today: string }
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

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'set-role':
      return { ...state, role: action.role }
    case 'select-employee':
      return { ...state, selectedEmployeeId: action.employeeId }
    case 'reset-demo':
      return createInitialState(action.today)
    case 'dismiss-notice':
      return { ...state, notice: null }
  }
}

export type StoredLoad = { status: 'missing' } | { status: 'invalid' } | { status: 'ok'; state: AppState }

/**
 * Decides which state the app starts with: saved state of the current week is kept,
 * anything stale, missing or corrupt is replaced by fresh demo data for the current week.
 */
export function resolveInitialState(loaded: StoredLoad, today: IsoDate): AppState {
  if (loaded.status === 'missing') return createInitialState(today)
  if (loaded.status === 'invalid') return { ...createInitialState(today), notice: 'storage-recovered' }
  if (loaded.state.weekStart !== startOfWeek(today)) {
    return { ...createInitialState(today), notice: 'week-refreshed' }
  }
  return loaded.state
}